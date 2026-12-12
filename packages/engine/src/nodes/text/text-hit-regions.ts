import type { TextNodeDocument } from "@punchpress/punch-schema";
import { getPaintHitStyle } from "../../appearance/paint-extent";
import type { BoundsEdges, PathContour } from "../../primitives/geometry-types";
import { createPaintedHitRegion } from "../../primitives/node-geometry";
import type { TextGlyphLayout } from "./text-types";

const isWhitespaceGlyph = (char: string) => {
  return char.trim().length === 0;
};

export const getTextHitPadding = (node: Pick<TextNodeDocument, "fontSize">) => {
  return Math.max(8, Math.min(node.fontSize * 0.24, 24));
};

export const getBoundsContours = (bbox: BoundsEdges): PathContour[] => {
  return [
    {
      closed: true,
      points: [
        { x: bbox.minX, y: bbox.minY },
        { x: bbox.maxX, y: bbox.minY },
        { x: bbox.maxX, y: bbox.maxY },
        { x: bbox.minX, y: bbox.maxY },
      ],
    },
  ];
};

const createBridgeContour = (
  left: number,
  right: number,
  top: number,
  bottom: number
): PathContour => {
  return {
    closed: true,
    points: [
      { x: left, y: top },
      { x: right, y: top },
      { x: right, y: bottom },
      { x: left, y: bottom },
    ],
  };
};

export const buildWordBridgeContours = (
  layout: TextGlyphLayout,
  node: Pick<TextNodeDocument, "fontSize">
): PathContour[] => {
  const contours: PathContour[] = [];
  const verticalPadding = getTextHitPadding(node) / 2;

  for (let index = 1; index < layout.glyphs.length; index += 1) {
    const leftGlyph = layout.glyphs[index - 1];
    const rightGlyph = layout.glyphs[index];

    if (!(leftGlyph && rightGlyph)) {
      continue;
    }

    if (
      isWhitespaceGlyph(leftGlyph.char) ||
      isWhitespaceGlyph(rightGlyph.char)
    ) {
      continue;
    }

    if (!(leftGlyph.bounds.width > 0 && rightGlyph.bounds.width > 0)) {
      continue;
    }

    const left = leftGlyph.baseX + leftGlyph.bounds.maxX;
    const right = rightGlyph.baseX + rightGlyph.bounds.minX;

    if (!(Number.isFinite(left) && Number.isFinite(right) && right > left)) {
      continue;
    }

    contours.push(
      createBridgeContour(
        left,
        right,
        Math.min(
          leftGlyph.baseY + leftGlyph.bounds.minY,
          rightGlyph.baseY + rightGlyph.bounds.minY
        ) - verticalPadding,
        Math.max(
          leftGlyph.baseY + leftGlyph.bounds.maxY,
          rightGlyph.baseY + rightGlyph.bounds.maxY
        ) + verticalPadding
      )
    );
  }

  return contours;
};

export const createTextHitRegions = (
  node: TextNodeDocument,
  contours: readonly PathContour[],
  bridgeContours: readonly PathContour[] = []
) => {
  const hitRegions = [
    createPaintedHitRegion({
      contours,
      ...getPaintHitStyle(node),
    }),
  ];

  if (bridgeContours.length > 0) {
    hitRegions.push(
      createPaintedHitRegion({
        contours: bridgeContours,
        fill: "#000000",
      })
    );
  }

  if (contours.length > 0) {
    hitRegions.push(
      createPaintedHitRegion({
        contours,
        stroke: "#000000",
        strokeWidth: getTextHitPadding(node),
      })
    );
  }

  return hitRegions;
};
