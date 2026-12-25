import { z } from "zod";
import { applyAgentEdit } from "../edit/apply-agent-edit";
import { fetchImageWithGlobalFetch } from "../edit/load-image";
import { duplicateFrameInput } from "../edit/op-schema";
import { finishWorking, markWorking } from "../presence/agent-presence";
import { readNodes, readSelection } from "../read/read-document";
import { AGENT_GUIDES, getOptionsGuide } from "./agent-guides";
import { commentTools } from "./comment-tools";
import { describeDocument, documentTools } from "./document-tools";
import { agentImageTools } from "./image-tools";
import { previewFonts } from "./preview-fonts";
import { renderTools } from "./render-tools";
import {
  detail,
  error,
  json,
  type ToolCall,
  target,
  text,
} from "./tool-helpers";
import { listAgentFonts, resolveFrameId } from "./tool-targets";

export type { ToolCall, ToolContent } from "./tool-helpers";

export const agentTools = {
  read_document: {
    description:
      "Orient: the document you are in, its frames, selection, fonts, missing fonts, and which agents are working where. Call this first.",
    input: z.object({}),
    run: (call: ToolCall) => json(describeDocument(call, call.session)),
  },
  ...documentTools,
  read_nodes: {
    description:
      "A frame's or node's layers as a tree of focused nodes: record fields plus frame-local x/y (see `origin`) and drawn `bounds`.",
    input: z.object({
      ...target,
      detail,
      node: z
        .string()
        .optional()
        .describe("Read under this node instead of a frame."),
      depth: z.number().int().min(1).optional(),
    }),
    run: (
      { session }: ToolCall,
      args: {
        frame?: string;
        node?: string;
        detail?: "summary" | "full";
        depth?: number;
      }
    ) =>
      json(
        readNodes(
          session.editor,
          args.node ??
            resolveFrameId(session, args.frame, { optional: true }) ??
            "root",
          args.depth,
          args.detail
        )
      ),
  },
  read_selection: {
    description:
      "The nodes the person has selected, as focused nodes. For 'this' / 'the selected ...'.",
    input: z.object({ detail }),
    run: ({ session }: ToolCall, args: { detail?: "summary" | "full" }) =>
      json(readSelection(session, args.detail)),
  },
  duplicate_frame: {
    description:
      "Copy a frame and all its layers with fresh ids and shared assets. Returns frameId and idMap (original to copy) for edits. Also available as a duplicate_frame op inside edit.",
    input: duplicateFrameInput,
    run: async (call: ToolCall, args: z.infer<typeof duplicateFrameInput>) => {
      const result = await runEdit(call, {
        frame: args.frame,
        ops: [{ ...args, op: "duplicate_frame" }],
      });
      return json(result.duplicates?.[0]);
    },
  },
  edit: {
    description:
      "Apply typed ops atomically: create (frame/text/shape/group), duplicate_frame, update, delete, move, place_svg (editable paths), place_image. Use effects for native drop shadows and outline for outside strokes. Ops run in order and may reference ids created earlier in the batch. Any failure applies nothing and names the op. Writes never enter the person's undo history. Read the `ops` guide for every field.",
    input: z.object({
      ...target,
      ops: z.array(z.record(z.string(), z.unknown())).min(1),
    }),
    run: async (call: ToolCall, args: { frame?: string; ops: unknown[] }) =>
      json(await runEdit(call, args)),
  },
  ...renderTools,
  ...agentImageTools,
  start_working: {
    description:
      "Show the person you are working on these frames or nodes (a pixel halo), e.g. before a long image generation. Edits mark what they touch on their own.",
    input: z.object({ nodeIds: z.array(z.string()).min(1) }),
    run: ({ session }: ToolCall, args: { nodeIds: string[] }) => {
      markWorking(session, args.nodeIds);
      return json({ ok: true });
    },
  },
  finish_working: {
    description:
      "Tell the canvas you are done. Call after your last look, when the task is finished. Changes nothing else.",
    input: z.object({}),
    run: ({ session }: ToolCall) => {
      finishWorking(session);
      return json({ ok: true });
    },
  },
  ...commentTools,
  preview_fonts: previewFonts,
  list_fonts: {
    description:
      "Font families and styles the host can supply. Text ops must name one of these.",
    input: z.object({ query: z.string().optional() }),
    run: ({ host, session }: ToolCall, args: { query?: string }) =>
      json(
        listAgentFonts(host, session.editor)
          .filter(
            (font) =>
              !args.query ||
              font.family.toLowerCase().includes(args.query.toLowerCase())
          )
          .map((font) => ({
            family: font.family,
            postscriptName: font.postscriptName,
            style: font.style,
          }))
      ),
  },
  read_guide: {
    description:
      "Detailed guides, on demand: `ops` (every op and field, with examples), `options` (ranges and formats of fields the host also shows as options), `print` (print frames).",
    input: z.object({ topic: z.enum(["ops", "options", "print"]).optional() }),
    run: (_call: ToolCall, args: { topic?: "ops" | "options" | "print" }) =>
      text(
        args.topic === "options"
          ? getOptionsGuide()
          : AGENT_GUIDES[args.topic ?? "ops"]
      ),
  },
} as const;

export type AgentToolName = keyof typeof agentTools;

const runEdit = async (
  { host, session }: ToolCall,
  args: { frame?: string; ops: unknown[] }
) => {
  const { editor } = session;
  const result = await applyAgentEdit(
    {
      fetchImage: host.fetchImage ?? fetchImageWithGlobalFetch,
      fonts: listAgentFonts(host, editor),
      readImageFile: host.readImageFile,
      isOpen: () => host.isOpen?.(editor) ?? true,
      session,
    },
    {
      frameId: resolveFrameId(session, args.frame, { optional: true }),
      ops: args.ops,
    }
  );
  return "error" in result
    ? error(`Op ${result.opIndex}: ${result.error}`)
    : result;
};
