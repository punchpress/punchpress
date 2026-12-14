import {
  buildNodeCapabilityGeometry,
  createDefaultNode,
  type Editor,
  TEXT_TRACKING_RANGE,
} from "@punchpress/engine";
import { z } from "zod";
import type { FontPreviewRequest } from "../agent-host";
import { toBase64 } from "../base64";
import { fontRef, type FontRefInput } from "../edit/op-schema";
import { resolveFont, type AgentFont } from "../edit/resolve-font";
import { error, json, type ToolCall, type ToolContent } from "./tool-helpers";
import { listAgentFonts } from "./tool-targets";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const input = z.object({
  text: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[^\r\n]*\S[^\r\n]*$/, "Use a single line with visible text."),
  fonts: z.array(fontRef).min(1).max(24),
  tracking: z
    .number()
    .min(TEXT_TRACKING_RANGE.min)
    .max(TEXT_TRACKING_RANGE.max)
    .optional()
    .describe("Letter spacing in 1/1000 em."),
  fill: color.optional().describe("Text color, default #000000."),
  background: color.optional().describe("Sheet color, default #ffffff."),
});
type PreviewInput = z.infer<typeof input>;
type Sample = FontPreviewRequest["samples"][number];

export const previewFonts = {
  description:
    "Compare custom text in 1–24 faces from list_fonts, in order, as a labeled PNG without editing the document. Each sample fits its cell. Reports unavailable fonts, missing glyphs and ink dimensions at 100 px.",
  input,
  run: async (
    { host, session: { editor } }: ToolCall,
    args: PreviewInput
  ): Promise<ToolContent[]> => {
    if (!host.renderFontPreview)
      return error(
        "Font previews require a rendering host. Try the PunchPress desktop app."
      );
    const fonts = listAgentFonts(host, editor);
    const samples: Sample[] = [];
    for (const ref of args.fonts) {
      samples.push(await buildSample(editor, fonts, ref, args));
    }
    const summary = samples.map(({ label, geometry, error }) => ({
      label,
      error,
      ...(geometry && {
        width: Math.round(geometry.bbox.width),
        height: Math.round(geometry.bbox.height),
      }),
    }));
    if (!samples.some((sample) => sample.geometry))
      return error(JSON.stringify(summary));
    const png = await host.renderFontPreview({
      samples,
      fill: args.fill ?? "#000000",
      background: args.background ?? "#ffffff",
    });
    return [
      { data: toBase64(png), mimeType: "image/png", type: "image" },
      ...json(summary),
    ];
  },
};

const buildSample = async (
  editor: Editor,
  fonts: readonly AgentFont[],
  ref: FontRefInput,
  args: PreviewInput
): Promise<Sample> => {
  let label =
    "family" in ref
      ? [ref.family, ref.style].filter(Boolean).join(" ")
      : ref.postscriptName;
  try {
    const face = resolveFont(fonts, ref);
    label = face.fullName;
    const font = await editor.fonts.loadFontForExport(face);
    const missing = [...new Set(args.text)].filter(
      (char) => !font.charToGlyph(char).index
    );
    if (missing.length)
      return {
        label,
        error: `Missing glyphs: ${JSON.stringify(missing.join(""))}`,
      };
    const geometry = buildNodeCapabilityGeometry(
      {
        ...createDefaultNode(face),
        text: args.text,
        fontSize: 100,
        tracking: args.tracking ?? 0,
      },
      font
    );
    if (!geometry?.ready || !geometry.paths.some((path) => path.d))
      return { label, error: "No visible outlines." };
    return { label, geometry };
  } catch (reason) {
    return {
      label,
      error: reason instanceof Error ? reason.message : String(reason),
    };
  }
};
