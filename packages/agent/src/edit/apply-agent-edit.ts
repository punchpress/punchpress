import type { AssetRecord } from "@punchpress/punch-schema";
import type { AgentContext } from "../agent-context";
import { type AgentEditResult, commitAgentEdit } from "./commit-agent-edit";
import type { FrameDuplicate } from "./duplicate-frame";
import { createImageAsset, loadImage } from "./load-image";
import { opHandlers } from "./node-ops";
import { type AgentOp, agentOpSchema } from "./op-schema";
import { prepareSvg, type PreparedSvg } from "./place-svg";

export type { AgentEditResult } from "./commit-agent-edit";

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
        const asset = createImageAsset(image, op.name ?? "Image");
        images.set(opIndex, await editor.assets.uploadPixels(asset));
      } catch (error) {
        return { error: messageOf(error), ok: false, opIndex };
      }
    }
  }

  return commitAgentEdit(context, {
    touches: (nodeId) => ops.some((op) => touchesNode(op, nodeId)),
    write: (copy, validate) => {
      const duplicates: FrameDuplicate[] = [];
      const touched = new Set<string>();
      for (const [opIndex, op] of ops.entries()) {
        try {
          const ctx = {
            copy,
            duplicates,
            defaultFont: editor.nodes.fonts.getDefault(),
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
          validate();
        } catch (error) {
          return { error: messageOf(error), ok: false, opIndex };
        }
      }
      return { duplicates, touched };
    },
  });
};

const touchesNode = (op: AgentOp, nodeId: string) =>
  ("id" in op && op.id === nodeId) ||
  ("ids" in op && (op.ids as string[]).includes(nodeId));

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
