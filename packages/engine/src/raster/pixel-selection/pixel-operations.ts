import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type {
  RasterMatrix,
  RasterPlaneMaskOperation,
  RasterRect,
} from "../contracts";
import { expandFrameRasterToBounds } from "../raster-stroke-expansion";
import { planExtension } from "../raster-surface-extension";
import type { SelectionMask } from "./mask";
import { isPixelTargetCurrent, resolvePixelTarget } from "./pixel-target";
import type { SelectionPlane } from "./plane";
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

  if (contents === "background") return editor.pixelSelection.paint.background;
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

  return applyOperation(editor, target, layer, requested, historyName);
};

export const fillRegion = async (
  editor: Editor,
  node: ImageNodeDocument,
  plane: SelectionPlane,
  mask: SelectionMask
) => {
  const layer = await preparePlaneLayer(editor, plane, node.id);
  if (!layer || editor.nodes.activeLayer !== node) return false;
  return applyOperation(
    editor,
    { node, mask },
    layer,
    {
      fill: editor.pixelSelection.paint.foreground,
      opacity: 1,
      preserveTransparency: !!node.alphaLocked,
    },
    "paint bucket"
  );
};
const applyOperation = (
  editor: Editor,
  target: { node: ImageNodeDocument; mask: SelectionMask },
  layer: NonNullable<Awaited<ReturnType<typeof preparePlaneLayer>>>,
  requested: RasterPlaneMaskOperation,
  historyName: string
) => {
  let operation = requested;
  if (target.node.alphaLocked) {
    if (operation === "clear") return false;
    operation = { ...operation, preserveTransparency: true };
  }
  const grows = operation !== "clear" && !operation.preserveTransparency;
  const bounds = getMappedBounds(layer.planeToSurface, target.mask.rect);
  const extension =
    grows && target.node.parentId !== "root"
      ? planExtension(editor, target.node, {
          x: bounds.minX,
          y: bounds.minY,
          width: bounds.maxX - bounds.minX,
          height: bounds.maxY - bounds.minY,
        })
      : null;
  const mark = editor.history.mark(historyName);
  const resize = extension
    ? editor.rasterSurface?.extendSurface?.(extension)
    : null;
  const patch = editor.rasterSurface?.applyPlaneMask?.({
    ...layer,
    bounds: resize && extension ? extension.bounds : layer.bounds,
    mask: target.mask,
    operation,
  });

  if (!patch) {
    resize?.undo();
    editor.history.revertToMark(mark);
    return false;
  }

  const rebase = grows
    ? expandFrameRasterToBounds(editor, target.node, bounds)
    : null;

  editor.history.commit(mark, combinePatches(resize, patch, rebase));
  return true;
};

export const getMappedBounds = (
  matrix: RasterMatrix,
  rect: Readonly<RasterRect>
) => {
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
