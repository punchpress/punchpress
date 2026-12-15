import type { Editor } from "../../editor";
import type {
  RasterMatrix,
  RasterPlaneMaskOperation,
  RasterRect,
} from "../contracts";
import { expandFrameRasterToBounds } from "../raster-stroke-expansion";
import { isPixelTargetCurrent, resolvePixelTarget } from "./pixel-target";
import { preparePlaneLayer } from "./plane-layer";
import { combinePatches } from "./plane-raster-layer";

export type FillContents =
  | "background"
  | "black"
  | "foreground"
  | "gray"
  | "white"
  | { color: string };

export type FillOptions = {
  contents: FillContents;
  opacity?: number;
  preserveTransparency?: boolean;
};

const FIXED_FILL_COLORS = {
  background: "#ffffff",
  black: "#000000",
  gray: "#808080",
  white: "#ffffff",
} as const;

export const clearSelectedPixels = (editor: Editor) =>
  applyMaskOperation(editor, "clear", "clear");

export const fillSelection = (editor: Editor, options: FillOptions) =>
  applyMaskOperation(
    editor,
    {
      fill: resolveFillColor(editor, options.contents),
      opacity: Math.min(1, Math.max(0, options.opacity ?? 1)),
      preserveTransparency: Boolean(options.preserveTransparency),
    },
    "fill"
  );

export const resolveFillColor = (editor: Editor, contents: FillContents) => {
  if (typeof contents === "object") {
    return contents.color;
  }

  return contents === "foreground"
    ? (editor.tools.getBrushSettings("brush")?.color ?? "#000000")
    : FIXED_FILL_COLORS[contents];
};

const applyMaskOperation = async (
  editor: Editor,
  requested: RasterPlaneMaskOperation,
  historyName: string
) => {
  const target = resolvePixelTarget(editor);
  const layer = target
    ? await preparePlaneLayer(editor, target.plane, target.node.id)
    : null;

  if (!(target && layer && isPixelTargetCurrent(editor, target))) {
    return false;
  }

  let operation = requested;
  if (target.node.alphaLocked) {
    if (operation === "clear") return false;
    operation = { ...operation, preserveTransparency: true };
  }
  const mark = editor.history.mark(historyName);
  const patch = editor.rasterSurface?.applyPlaneMask?.({
    ...layer,
    mask: target.mask,
    operation,
  });

  if (!patch) {
    editor.history.revertToMark(mark);
    return false;
  }

  const grows = operation !== "clear" && !operation.preserveTransparency;
  const rebase = grows
    ? expandFrameRasterToBounds(
        editor,
        target.node,
        getMappedBounds(layer.planeToSurface, target.mask.rect)
      )
    : null;

  editor.history.commit(mark, combinePatches(patch, rebase));
  return true;
};

const getMappedBounds = (matrix: RasterMatrix, rect: Readonly<RasterRect>) => {
  const points = [
    [rect.x, rect.y],
    [rect.x + rect.width, rect.y],
    [rect.x, rect.y + rect.height],
    [rect.x + rect.width, rect.y + rect.height],
  ].map(([x, y]) => ({
    x: matrix.a * x + matrix.c * y + matrix.e,
    y: matrix.b * x + matrix.d * y + matrix.f,
  }));

  return {
    maxX: Math.max(...points.map((point) => point.x)),
    maxY: Math.max(...points.map((point) => point.y)),
    minX: Math.min(...points.map((point) => point.x)),
    minY: Math.min(...points.map((point) => point.y)),
  };
};
