import type { TextNodeDocument } from "@punchpress/punch-schema";
import type { OpenTypeFont } from "../../fonts/opentype-types";
import type { Bounds } from "../../primitives/geometry-types";
import { getBounds, translateContours } from "../../primitives/path-geometry";
import { layoutGlyphs } from "./warp-layout";

export const measureStraightText = (
  node: Pick<
    TextNodeDocument,
    "characterStyles" | "fontSize" | "text" | "tracking"
  >,
  font: OpenTypeFont
): Bounds => {
  const layout = layoutGlyphs(node, font);
  const mergedContours: ReturnType<typeof translateContours> = [];

  for (const glyph of layout.glyphs) {
    mergedContours.push(
      ...translateContours(glyph.contours, glyph.baseX, glyph.baseY)
    );
  }

  if (mergedContours.length === 0) {
    return {
      minX: -40,
      minY: -20,
      maxX: 40,
      maxY: 20,
      width: 80,
      height: 40,
    };
  }

  return getBounds(mergedContours);
};
