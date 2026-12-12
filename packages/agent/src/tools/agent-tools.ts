import {
  answerComment,
  type Editor,
  readComments,
  writeComment,
} from "@punchpress/engine";
import { z } from "zod";
import type { AgentIdentity } from "../agent-context";
import type { AgentHost } from "../agent-host";
import { toBase64 } from "../base64";
import { applyAgentEdit } from "../edit/apply-agent-edit";
import { fetchImageWithGlobalFetch } from "../edit/load-image";
import { finishWorking, markWorking } from "../presence/agent-presence";
import { readDocument, readNodes, readSelection } from "../read/read-document";
import type { AgentSession } from "../session/agent-session";
import { AGENT_GUIDES, getOptionsGuide } from "./agent-guides";
import { AgentToolError } from "./tool-error";
import { listAgentFonts, resolveFrameId } from "./tool-targets";

export interface ToolCall {
  agent: AgentIdentity;
  host: AgentHost;
  session: AgentSession;
}

export type ToolContent =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: "image/png" };

const SCREENSHOT_LONG_EDGE = 1568;
// Chromium's canvas limits: 16,384 px a side, about 268 MP.
const MAX_CANVAS_EDGE = 16_384;
const MAX_CANVAS_PIXELS = 268_000_000;

const detail = z
  .enum(["summary", "full"])
  .optional()
  .describe(
    "summary omits contours and paint stacks, includes conservative inkBounds with effects. full (default) returns record fields."
  );
const target = {
  frame: z
    .string()
    .optional()
    .describe(
      "Frame id. Omitted: the frame holding the selection, else the only frame."
    ),
};

// Cape's tool set, cut to what Zach's real sessions used (read_page,
// edit_frame, get_screenshot, export_frame, read_layers, read_selection,
// list_fonts, read_guide, finish_working) plus Paper's start_working.
export const agentTools = {
  read_document: {
    description:
      "Orient: the open document's frames, selection, fonts, missing fonts, and which agents are working where. Call this first.",
    input: z.object({}),
    run: ({ session }: ToolCall) => json(readDocument(session)),
  },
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
  edit: {
    description:
      "Apply typed ops atomically: create (frame/text/shape/group), update, delete, move, place_svg (editable paths), place_image. Use effects for native drop shadows and outline for outside strokes. Ops run in order and may reference ids created earlier in the batch. Any failure applies nothing and names the op. Writes never enter the person's undo history. Read the `ops` guide for every field.",
    input: z.object({
      ...target,
      ops: z.array(z.record(z.string(), z.unknown())).min(1),
    }),
    run: async (
      { host, session }: ToolCall,
      args: { frame?: string; ops: unknown[] }
    ) => {
      const { editor } = session;
      const result = await applyAgentEdit(
        {
          fetchImage: host.fetchImage ?? fetchImageWithGlobalFetch,
          fonts: listAgentFonts(host, editor),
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
        : json(result);
    },
  },
  get_screenshot: {
    description:
      "Look at a frame as it renders (inline PNG). Optional background overrides this screenshot only (#rrggbb or null for transparent). Call after a batch of edits and before finishing. `region` is frame-local.",
    input: z.object({
      ...target,
      background: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .nullable()
        .optional(),
      region: z
        .object({
          x: z.number(),
          y: z.number(),
          width: z.number().positive(),
          height: z.number().positive(),
        })
        .optional(),
      scale: z.number().min(0.05).max(2).optional(),
    }),
    run: async (
      { host, session }: ToolCall,
      args: {
        frame?: string;
        background?: string | null;
        region?: { x: number; y: number; width: number; height: number };
        scale?: number;
      }
    ) => {
      const { editor } = session;
      const frameId = resolveFrameId(session, args.frame);
      assertNotEditingText(editor);
      const frame: any = editor.getNode(frameId);
      const box = args.region ?? {
        height: frame.height,
        width: frame.width,
        x: 0,
        y: 0,
      };
      const scale =
        args.scale ??
        Math.min(1, SCREENSHOT_LONG_EDGE / Math.max(box.width, box.height));
      const image = await host.renderFrame(editor, {
        background: args.background,
        frameId,
        region: args.region,
        scale,
      });
      return [
        {
          data: toBase64(image.png),
          mimeType: "image/png" as const,
          type: "image" as const,
        },
        {
          text: `${frame.name}: ${image.width}x${image.height} px at scale ${round(scale)}.`,
          type: "text" as const,
        },
      ];
    },
  },
  export_frame: {
    description:
      "Save a frame at full print size as PNG or SVG (fonts embedded). For deliverables; use get_screenshot to look.",
    input: z.object({
      ...target,
      format: z.enum(["png", "svg"]).optional(),
      scale: z.number().min(0.1).max(4).optional(),
      to: z.string().optional().describe("Folder; host default when omitted."),
    }),
    run: async (
      { host, session }: ToolCall,
      args: {
        frame?: string;
        format?: "png" | "svg";
        scale?: number;
        to?: string;
      }
    ) => {
      const { editor } = session;
      const frameId = resolveFrameId(session, args.frame);
      assertNotEditingText(editor);
      const frame: any = editor.getNode(frameId);
      const scale = args.scale ?? 1;
      const tooBig =
        Math.max(frame.width, frame.height) * scale > MAX_CANVAS_EDGE ||
        frame.width * frame.height * scale * scale > MAX_CANVAS_PIXELS;
      if (args.format !== "svg" && tooBig) {
        throw new AgentToolError(
          `At scale ${scale} this frame is too large to render (${MAX_CANVAS_EDGE} px a side, 268 MP); use a smaller scale.`
        );
      }
      return json(
        await host.exportFrame(editor, {
          format: args.format ?? "png",
          frameId,
          scale,
          to: args.to,
        })
      );
    },
  },
  start_working: {
    description:
      "Show the person you are working on these frames or nodes (a shimmer), e.g. before a long image generation. Edits mark what they touch on their own.",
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
  read_comments: {
    description:
      "The person's comment threads: number, status (open, fixing, fixed, resolved), anchor in frame-local coordinates, the anchored layer, and every comment oldest first. Defaults to open and fixing threads.",
    input: z.object({
      status: z.enum(["open", "fixing", "fixed", "resolved", "all"]).optional(),
    }),
    run: (
      { session }: ToolCall,
      args: { status?: "open" | "fixing" | "fixed" | "resolved" | "all" }
    ) => json(readComments(session.editor, args)),
  },
  answer_comment: {
    description:
      "Reply to a thread and/or set its work status: `fixing` while you work on it, `fixed` when done (the person reviews and resolves), `open` to hand it back. Agents cannot resolve.",
    input: z.object({
      number: z
        .number()
        .int()
        .positive()
        .describe("Thread number from read_comments."),
      reply: z.string().min(1).optional(),
      status: z.enum(["open", "fixing", "fixed"]).optional(),
    }),
    run: (
      { agent, session }: ToolCall,
      args: {
        number: number;
        reply?: string;
        status?: "open" | "fixing" | "fixed";
      }
    ) =>
      commentResult(
        session,
        answerComment(
          session.editor,
          { ...args, agentName: agent.name },
          session.commit
        )
      ),
  },
  write_comment: {
    description:
      "Start a new comment thread for the person: on a layer (`nodeId`), at a frame-local point (`x`, `y`), or over a frame-local region (`x`, `y`, `w`, `h`). `frameId` defaults to the frame under the point.",
    input: z.object({
      target: z.union([
        z.object({ nodeId: z.string().min(1) }),
        z.object({
          frameId: z.string().optional(),
          x: z.number(),
          y: z.number(),
          w: z.number().positive(),
          h: z.number().positive(),
        }),
        z.object({
          frameId: z.string().optional(),
          x: z.number(),
          y: z.number(),
        }),
      ]),
      text: z.string().min(1),
    }),
    run: (
      { agent, session }: ToolCall,
      args: {
        target: Parameters<typeof writeComment>[1]["target"];
        text: string;
      }
    ) =>
      commentResult(
        session,
        writeComment(
          session.editor,
          { agentName: agent.name, target: args.target, text: args.text },
          session.commit
        )
      ),
  },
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

const text = (value: string): ToolContent[] => [{ text: value, type: "text" }];
const json = (value: unknown) => text(JSON.stringify(value));
const round = (value: number) => Math.round(value * 1000) / 1000;

// Comment refusals (tldraw `CommentWriteRefusal`) come back as tool errors
// that name the refusal.
// A room peer's comment write is done once the room has it.
const commentResult = async (
  session: AgentSession,
  result: { ok: true } | { ok: false; refusal: string }
) => {
  if ("refusal" in result) {
    return error(`Refused: ${result.refusal}.`);
  }

  await session.settle?.();
  return json(result);
};

const error = (message: string): never => {
  throw new AgentToolError(message);
};

// Rendering commits the person's open text edit (engine `getDocumentAsync`),
// so looking waits until they finish typing.
const assertNotEditingText = (editor: Editor) => {
  if (editor.editingNodeId) {
    throw new AgentToolError(
      "busy: the person is editing text; retry shortly."
    );
  }
};
