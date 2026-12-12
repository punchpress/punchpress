import type { TextNodeDocument } from "@punchpress/punch-schema";
import type { OpenTypeFont } from "../../fonts/opentype-types";
import type { LayoutGlyph } from "./text-types";
import { layoutGlyphs } from "./warp-layout";

/**
 * Caret x positions for each index 0..n in the straight layout. Between two
 * glyphs the caret sits in the middle of their visible gap, so it follows
 * kerning and tracking; whitespace falls back to its advance box.
 */
export const getTextCaretStops = (
  node: Pick<
    TextNodeDocument,
    "characterStyles" | "fontSize" | "text" | "tracking"
  >,
  font: OpenTypeFont
) => {
  const { glyphs } = layoutGlyphs(node, font);

  if (glyphs.length === 0) {
    return [0];
  }

  const getLeft = (glyph: LayoutGlyph) =>
    glyph.bounds.width > 0 ? glyph.baseX + glyph.bounds.minX : glyph.baseX;
  const getRight = (glyph: LayoutGlyph) =>
    glyph.bounds.width > 0
      ? glyph.baseX + glyph.bounds.maxX
      : glyph.baseX + glyph.advance;

  const lastGlyph = glyphs.at(-1)!;

  return [
    getLeft(glyphs[0]),
    ...glyphs.slice(1).map((glyph, index) => {
      return (getRight(glyphs[index]) + getLeft(glyph)) / 2;
    }),
    getRight(lastGlyph),
  ];
};
