import type { ShapeKindDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import { getTopmostArtboardAtPoint } from "../nodes/artboard/artboard-hit-test";
import type { Point } from "../primitives/geometry-types";
import { getViewportWorldBounds } from "../viewport/viewport-queries";

const SHAPE_WIDTH_RATIO = 0.2;
const TEXT_FONT_SIZE_RATIO = 0.08;
const RECTANGLE_ASPECT_RATIO = 0.64;
const ELLIPSE_ASPECT_RATIO = 0.74;
const STAR_ASPECT_RATIO = 1;

const roundToStep = (value: number, step = 10) => {
  return Math.max(step, Math.round(value / step) * step);
};

const getReferenceBounds = (
  editor: Editor,
  point: Point | null | undefined
) => {
  const artboard = point ? getTopmostArtboardAtPoint(editor, point) : null;
  const artboardBounds = artboard
    ? editor.getNodeWorldBounds(artboard.id)
    : null;

  return artboardBounds || getViewportWorldBounds(editor);
};

const getShapeAspectRatio = (shape: ShapeKindDocument) => {
  if (shape === "ellipse") {
    return ELLIPSE_ASPECT_RATIO;
  }

  if (shape === "star") {
    return STAR_ASPECT_RATIO;
  }

  return RECTANGLE_ASPECT_RATIO;
};

export const getErgonomicShapePatch = (
  editor: Editor,
  point: Point | null | undefined,
  shape: ShapeKindDocument = "polygon"
) => {
  const bounds = getReferenceBounds(editor, point);
  if (!bounds) {
    return null;
  }

  const width = roundToStep(bounds.width * SHAPE_WIDTH_RATIO);
  const height = roundToStep(width * getShapeAspectRatio(shape));

  return {
    height,
    width,
  };
};

export const getErgonomicTextPatch = (
  editor: Editor,
  point: Point | null | undefined
) => {
  const bounds = getReferenceBounds(editor, point);
  if (!bounds) {
    return null;
  }

  const fontSize = roundToStep(bounds.width * TEXT_FONT_SIZE_RATIO);

  return { fontSize };
};
