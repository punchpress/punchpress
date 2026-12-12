import type { Editor } from "@punchpress/engine";
import {
  type AssetRecord,
  AssetRecordType,
  findRecordIssues,
  type PunchRecord,
} from "@punchpress/punch-schema";
import { areRecordsEqual } from "@punchpress/store";
import type { AgentContext } from "../agent-context";
import { walkPresence } from "../presence/agent-presence";
import { loadImage } from "./load-image";
import { opHandlers } from "./node-ops";
import { type AgentOp, agentOpSchema } from "./op-schema";
import { prepareSvg, type PreparedSvg } from "./place-svg";
import { AgentOpError, WorkingCopy } from "./working-copy";

export type AgentEditResult =
  | { ok: true; created: string[]; updated: string[]; deleted: string[] }
  | { ok: false; opIndex: number; error: string };

const IDLE_TIMEOUT_MS = 5000;
const IDLE_POLL_MS = 50;

// tldraw agent kit's act loop (`sanitizeAction` → `applyAction` →
// `getResult`) as one atomic batch: every op runs against a working copy,
// the result is validated, then one session `commit` writes it, off the
// person's undo stack.
export const applyAgentEdit = async (
  context: AgentContext,
  input: { frameId?: string | null; ops: unknown[] }
): Promise<AgentEditResult> => {
  const { session } = context;
  const { editor } = session;
  const ops: AgentOp[] = [];

  for (const [opIndex, raw] of input.ops.entries()) {
    const parsed = agentOpSchema.safeParse(raw);
    if (!parsed.success) {
      return { error: formatZodError(parsed.error), ok: false, opIndex };
    }
    ops.push(parsed.data);
  }

  // With a host asset store the pixels upload before the commit, so the
  // records the room sees carry URLs, not data URLs.
  const svgs = new Map<number, PreparedSvg>();
  const images = new Map<number, AssetRecord>();
  for (const [opIndex, op] of ops.entries()) {
    if (op.op === "place_svg") {
      try {
        svgs.set(opIndex, await prepareSvg(op));
      } catch (error) {
        return { error: messageOf(error), ok: false, opIndex };
      }
    }
    if (op.op === "place_image" && !("assetId" in op.source)) {
      try {
        const image = await loadImage(op.source, context.fetchImage);
        const asset = AssetRecordType.create({
          id: AssetRecordType.createId(),
          props: {
            h: image.height,
            mimeType: image.mimeType,
            name: op.name ?? "Image",
            src: image.dataUrl,
            w: image.width,
          },
          type: "image",
        });
        images.set(opIndex, await editor.assets.uploadPixels(asset));
      } catch (error) {
        return { error: messageOf(error), ok: false, opIndex };
      }
    }
  }

  if (!(await waitForIdle(editor, ops))) {
    return {
      error: "busy: the person is mid-gesture; retry shortly.",
      ok: false,
      opIndex: -1,
    };
  }

  if (!context.isOpen()) {
    return {
      error:
        "The document was closed or switched away from; read_document again.",
      ok: false,
      opIndex: -1,
    };
  }

  const before = editor.store.getRecords();
  const copy = new WorkingCopy(before);
  const touched = new Set<string>();

  for (const [opIndex, op] of ops.entries()) {
    try {
      const ctx = {
        copy,
        defaultFont: editor.getDefaultFont(),
        defaultParentId: input.frameId ?? "root",
        fonts: context.fonts,
        images,
        svgs,
        opIndex,
      };
      const ids = (
        opHandlers[op.op] as (op: AgentOp, ctx: unknown) => string[]
      )(op, ctx);
      for (const nodeId of ids) touched.add(nodeId);
      validateRecords(editor, copy, before);
    } catch (error) {
      return { error: messageOf(error), ok: false, opIndex };
    }
  }

  const diff = diffRecords(before, copy.records);
  session.commit(() => {
    editor.store.put(diff.puts);
    editor.store.remove(diff.removed);
  });

  for (const record of diff.puts) {
    if (record.typeName === "asset") {
      void editor.assets.upload(record as AssetRecord);
    }
  }

  const created = diff.puts
    .filter((r) => r.typeName === "node" && !before[r.id])
    .map((r) => r.id);

  // A room peer resolves once the room answered the push; a discarded push
  // rolled back to `before`: created records gone, deleted ones back,
  // updated ones equal to what they were.
  try {
    await session.settle?.();
  } catch (error) {
    return {
      error: `The room did not confirm the edit: ${messageOf(error)}`,
      ok: false,
      opIndex: -1,
    };
  }
  if (wasRolledBack(editor, before, diff)) {
    return {
      error: "The room rejected the edit; read_document again.",
      ok: false,
      opIndex: -1,
    };
  }

  walkPresence(
    session,
    [...touched],
    framesOf(copy, new WorkingCopy(before), touched)
  );

  return {
    created,
    deleted: diff.removed.filter((id) => before[id]?.typeName === "node"),
    ok: true,
    updated: diff.puts
      .filter((r) => r.typeName === "node" && before[r.id])
      .map((r) => r.id),
  };
};

const wasRolledBack = (
  editor: Editor,
  before: Readonly<Record<string, PunchRecord>>,
  diff: { puts: PunchRecord[]; removed: string[] }
) =>
  diff.removed.some((id) => editor.store.has(id)) ||
  diff.puts.some((record) => {
    const previous = before[record.id];
    const current = editor.store.get(record.id);
    if (!previous) return !current;
    return (
      !areRecordsEqual(record, previous) && areRecordsEqual(current, previous)
    );
  });

// Gestures (drag, scrub, stroke) and a text edit on a node the batch touches
// would fold the agent's write into, or overwrite it with, the person's.
const waitForIdle = async (editor: Editor, ops: AgentOp[]) => {
  const deadline = Date.now() + IDLE_TIMEOUT_MS;
  const isBusy = () =>
    editor.hasOpenHistoryStep ||
    (editor.editingNodeId !== null &&
      ops.some((op) => touchesNode(op, editor.editingNodeId)));

  while (isBusy()) {
    if (Date.now() > deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, IDLE_POLL_MS));
  }
  return true;
};

const touchesNode = (op: AgentOp, nodeId: string) =>
  ("id" in op && op.id === nodeId) ||
  ("ids" in op && (op.ids as string[]).includes(nodeId));

const validateRecords = (
  editor: Editor,
  copy: WorkingCopy,
  before: Readonly<Record<string, PunchRecord>>
) => {
  for (const record of copy.records.values()) {
    if (record !== before[record.id]) {
      const recordType = editor.store.schema.getType(record.typeName);
      if (!recordType) {
        throw new AgentOpError(`Unknown record type "${record.typeName}".`);
      }
      recordType.validate(record);
    }
  }
  const issues = findRecordIssues(Object.fromEntries(copy.records));
  if (issues.length > 0) {
    throw new AgentOpError(issues.join(" "));
  }
};

const diffRecords = (
  before: Readonly<Record<string, PunchRecord>>,
  after: Map<string, PunchRecord>
) => ({
  puts: [...after.values()].filter((record) => record !== before[record.id]),
  removed: Object.keys(before).filter((id) => !after.has(id)),
});

// Deleted nodes find their frame in the pre-batch records.
const framesOf = (
  copy: WorkingCopy,
  before: WorkingCopy,
  nodeIds: Set<string>
) => {
  const frames = new Set<string>();
  for (const nodeId of nodeIds) {
    const source = copy.hasNode(nodeId)
      ? copy
      : before.hasNode(nodeId)
        ? before
        : null;
    const frame = source?.frameOf(nodeId);
    if (frame && copy.hasNode(frame.id)) frames.add(frame.id);
  }
  return [...frames];
};

const formatZodError = (error: {
  issues: { path: PropertyKey[]; message: string }[];
}) =>
  error.issues
    .map((issue) => `${issue.path.join(".") || "op"}: ${issue.message}`)
    .join("; ");

const messageOf = (error: unknown) => {
  if (error && typeof error === "object" && "issues" in error) {
    return formatZodError(error as Parameters<typeof formatZodError>[0]);
  }
  return error instanceof Error ? error.message : String(error);
};
