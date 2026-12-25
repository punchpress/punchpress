import type { Editor } from "@punchpress/engine";
import {
  type AssetRecord,
  findRecordIssues,
  type PunchRecord,
} from "@punchpress/punch-schema";
import { areRecordsEqual } from "@punchpress/store";
import type { AgentContext } from "../agent-context";
import { walkPresence } from "../presence/agent-presence";
import { copyEditedMasks, type FrameDuplicate } from "./duplicate-frame";
import { AgentOpError, WorkingCopy } from "./working-copy";

export type AgentEditResult =
  | {
      ok: true;
      created: string[];
      updated: string[];
      deleted: string[];
      duplicates?: FrameDuplicate[];
    }
  | { ok: false; opIndex: number; error: string };

interface AgentWrite {
  duplicates?: FrameDuplicate[];
  touched: Set<string>;
}

const IDLE_TIMEOUT_MS = 5000;
const IDLE_POLL_MS = 50;

const refuse = (error: string) => ({ error, ok: false as const, opIndex: -1 });

export const commitAgentEdit = async (
  context: Pick<AgentContext, "isOpen" | "session">,
  {
    touches,
    write,
  }: {
    touches: (nodeId: string) => boolean;
    write: (
      copy: WorkingCopy,
      validate: () => void
    ) => AgentWrite | Extract<AgentEditResult, { ok: false }>;
  }
): Promise<AgentEditResult> => {
  const { session } = context;
  const { editor } = session;

  if (!(await waitForIdle(editor, touches))) {
    return refuse("busy: the person is mid-gesture; retry shortly.");
  }

  if (!context.isOpen()) {
    return refuse(
      "The document was closed or switched away from; read_document again."
    );
  }

  const before = editor.store.getRecords();
  const copy = new WorkingCopy(before);
  const written = write(copy, () => validateRecords(editor, copy, before));

  if ("error" in written) {
    return written;
  }

  const { duplicates = [], touched } = written;
  const diff = diffRecords(before, copy.records);
  session.commit(() => {
    editor.store.put(diff.puts);
    editor.store.remove(diff.removed);
    for (const { idMap } of duplicates) copyEditedMasks(editor, copy, idMap);
  });

  for (const record of diff.puts) {
    if (record.typeName === "asset") {
      void editor.assets.upload(record as AssetRecord);
    }
  }

  const created = diff.puts
    .filter((r) => r.typeName === "node" && !before[r.id])
    .map((r) => r.id);
  const wasEmpty = Object.values(before).every((r) => r.typeName !== "node");
  if (wasEmpty && created.length > 0) editor.viewport.fitDocument();

  try {
    await session.settle?.();
  } catch (error) {
    return refuse(
      `The room did not confirm the edit: ${error instanceof Error ? error.message : error}`
    );
  }
  if (wasRolledBack(editor, before, diff)) {
    return refuse("The room rejected the edit; read_document again.");
  }

  walkPresence(
    session,
    [...touched],
    framesOf(copy, new WorkingCopy(before), touched)
  );

  return {
    created,
    ...(duplicates.length ? { duplicates } : {}),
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

const waitForIdle = async (
  editor: Editor,
  touches: (nodeId: string) => boolean
) => {
  const deadline = Date.now() + IDLE_TIMEOUT_MS;
  const isBusy = () => {
    const editingNodeId = editor.tools.textEditing.nodeId;
    return (
      editor.history.hasOpenStep ||
      (editingNodeId !== null && touches(editingNodeId))
    );
  };

  while (isBusy()) {
    if (Date.now() > deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, IDLE_POLL_MS));
  }
  return true;
};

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
