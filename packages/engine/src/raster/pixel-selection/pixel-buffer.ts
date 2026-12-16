import {
  applyMatrixToPoint,
  invertMatrix,
  multiplyMatrix,
} from "../../affine-matrix";
import type { Editor } from "../../editor";
import { getRasterWritableBounds, getRasterTargetState } from "../brush-target";
import { planExtension } from "../raster-surface-extension";
import { getMaskCoverage } from "./mask";
import { resolveSelectionPlane } from "./plane";
import { preparePlaneLayer } from "./plane-layer";

export type PixelBuffer = NonNullable<Awaited<ReturnType<typeof readBuffer>>>;

export const writableImage = (editor: Editor) => {
  const target = getRasterTargetState(editor, { tool: "eraser" });
  const node =
    target.kind === "existing" ? editor.nodes.get(target.nodeId) : null;
  return node?.type === "image" && !editor.pixelSelection.isQuickMask
    ? node
    : null;
};

export const readBuffer = async (editor: Editor, expand: boolean) => {
  const node = writableImage(editor);
  const plane = resolveSelectionPlane(editor);
  const mask = editor.pixelSelection.getMask();
  if (!node || !plane) return null;
  const layer = await preparePlaneLayer(editor, plane, node.id);
  if (
    !layer ||
    writableImage(editor) !== node ||
    mask !== editor.pixelSelection.getMask()
  )
    return null;
  const pixels = editor.rasterSurface?.readSurfacePixels?.(node.id);
  if (!pixels) return null;
  const extension =
    expand && plane.kind === "frame"
      ? planExtension(
          editor,
          node,
          getRasterWritableBounds(editor, node) ?? undefined
        )
      : null;
  const bounds = extension?.bounds ?? layer.bounds;
  const { width, height } = extension?.pixelSize ?? pixels;
  if (width > 16384 || height > 16384 || width * height > 100000000)
    return null;
  let data = pixels.data;
  if (extension) {
    data = new Uint8ClampedArray(width * height * 4);
    const x = Math.round(((layer.bounds.x - bounds.x) * width) / bounds.width),
      y = Math.round(((layer.bounds.y - bounds.y) * height) / bounds.height);
    for (let row = 0; row < pixels.height; row++)
      data.set(
        pixels.data.subarray(
          row * pixels.width * 4,
          (row + 1) * pixels.width * 4
        ),
        ((row + y) * width + x) * 4
      );
  }
  const a = width / bounds.width,
    d = height / bounds.height;
  const toPixels = multiplyMatrix(
    { a, b: 0, c: 0, d, e: -bounds.x * a, f: -bounds.y * d },
    layer.planeToSurface
  );
  const toPlane = invertMatrix(toPixels);
  if (!toPlane) return null;
  const coverage = (x: number, y: number) => {
    const localX = x / a + bounds.x,
      localY = y / d + bounds.y;
    if (
      localX < 0 ||
      localY < 0 ||
      localX >= node.width ||
      localY >= node.height
    )
      return 0;
    if (!mask) return 1;
    const p = applyMatrixToPoint(toPlane, { x, y });
    return getMaskCoverage(mask, p.x, p.y) / 255;
  };
  return {
    node,
    extension,
    bounds,
    plane,
    mask,
    width,
    height,
    data,
    toPixels,
    toPlane,
    coverage,
    layer,
  };
};
