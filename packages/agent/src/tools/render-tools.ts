import { z } from "zod";
import { toBase64 } from "../base64";
import { AgentToolError } from "./tool-error";
import {
  assertNotEditingText,
  json,
  type ToolCall,
  target,
} from "./tool-helpers";
import { resolveFrameId } from "./tool-targets";

const SCREENSHOT_LONG_EDGE = 1568;
const MAX_CANVAS_EDGE = 16_384;
const MAX_CANVAS_PIXELS = 268_000_000;

export const renderTools = {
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
      const frame: any = editor.nodes.get(frameId);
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
      const frame: any = editor.nodes.get(frameId);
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
} as const;

const round = (value: number) => Math.round(value * 1000) / 1000;
