import type { TextNodeDocument } from "@punchpress/punch-schema";
import { getAlternates } from "../fonts/open-type-alternates";
import type { OpenTypeFont } from "../fonts/opentype-types";
import type { Bounds } from "../primitives/geometry-types";
import { commandsToContours, getBounds } from "../primitives/path-geometry";
import {
  getCharacterBaselineShiftPx,
  getCharacterKerningPx,
} from "./character-styles";
import type {
  LayoutGlyph,
  TextEstimateInput,
  TextGlyphLayout,
} from "./text-types";
import { resolveTrackingPx } from "./tracking";

export const estimateBounds = (node: TextEstimateInput): Bounds => {
  const halfWidth = Math.max(
    120,
    node.fontSize * Math.max(1, node.text.length * 0.28)
  );
  const halfHeight = Math.max(20, node.fontSize * 0.7);

  return {
    minX: -halfWidth,
    minY: -halfHeight,
    maxX: halfWidth,
    maxY: halfHeight,
    width: halfWidth * 2,
    height: halfHeight * 2,
  };
};

export const inflateBounds = (bbox: Bounds, amount: number): Bounds => {
  return {
    minX: bbox.minX - amount,
    minY: bbox.minY - amount,
    maxX: bbox.maxX + amount,
    maxY: bbox.maxY + amount,
    width: bbox.width + amount * 2,
    height: bbox.height + amount * 2,
  };
};

export const layoutGlyphs = (
  node: Pick<
    TextNodeDocument,
    "characterStyles" | "fontSize" | "text" | "tracking"
  >,
  font: OpenTypeFont
): TextGlyphLayout => {
  const text = node.text.length > 0 ? [...node.text] : [" "];
  const scale = node.fontSize / font.unitsPerEm;

  const glyphs: LayoutGlyph[] = [];
  const naturalGlyphCenters: number[] = [];
  let naturalCursorX = 0;

  for (const [characterIndex, char] of text.entries()) {
    const key = node.characterStyles?.[characterIndex]?.alternate;
    const glyph =
      (key &&
        getAlternates(font, char).find((item) => item.key === key)?.glyph) ||
      font.charToGlyph(char);
    const path = glyph.getPath(0, 0, node.fontSize);
    const contours = commandsToContours(path.commands, 1);
    const bounds = getBounds(contours);
    const naturalAdvance = (glyph.advanceWidth ?? font.unitsPerEm) * scale;
    const centerX =
      bounds.width > 0 ? (bounds.minX + bounds.maxX) / 2 : naturalAdvance / 2;

    glyphs.push({
      path: path.toPathData(3),
      char,
      contours,
      bounds,
      advance: naturalAdvance,
      baseX: naturalCursorX,
      baseY: -getCharacterBaselineShiftPx(node, characterIndex),
      centerX,
    });
    naturalGlyphCenters.push(naturalCursorX + centerX);
    naturalCursorX += naturalAdvance;
    if (characterIndex < text.length - 1) {
      naturalCursorX += getCharacterKerningPx(node, characterIndex);
    }
  }

  const naturalTotalWidth = Math.max(naturalCursorX, 0);
  const naturalCenteringOffset = -naturalTotalWidth / 2;

  for (let index = 0; index < glyphs.length; index += 1) {
    const glyph = glyphs[index];
    if (!glyph) {
      continue;
    }

    glyph.baseX += naturalCenteringOffset;
    naturalGlyphCenters[index] =
      (naturalGlyphCenters[index] ?? glyph.centerX) + naturalCenteringOffset;
  }

  const appliedTracking = resolveTrackingPx(node.tracking, node.fontSize);
  let firstCenter: number | undefined;
  let lastCenter = 0;
  let shift = 0;
  for (const [index, glyph] of glyphs.entries()) {
    const center = naturalGlyphCenters[index] ?? 0;
    if (glyph.advance !== 0) {
      if (firstCenter === undefined) firstCenter = center;
      else shift += Math.max(lastCenter - (center + shift), appliedTracking);
      lastCenter = center + shift;
    }
    glyph.baseX += shift;
  }
  const centerOrigin = ((firstCenter ?? 0) + lastCenter) / 2;
  for (const glyph of glyphs) glyph.baseX -= centerOrigin;

  const minX =
    glyphs.length > 0 ? Math.min(...glyphs.map((glyph) => glyph.baseX)) : 0;
  const maxX =
    glyphs.length > 0
      ? Math.max(...glyphs.map((glyph) => glyph.baseX + glyph.advance))
      : 0;
  const totalWidth = Math.max(maxX - minX, 0);

  return {
    glyphs,
    naturalGlyphCenters,
    naturalTotalWidth,
    appliedTracking,
    totalWidth,
  };
};
