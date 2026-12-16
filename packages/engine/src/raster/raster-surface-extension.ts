import type { ImageNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { RasterHistoryPatch, RasterRect } from "./contracts";

export const extendResidentSurface = (
  editor: Editor,
  node: ImageNodeDocument,
  writableBounds: RasterRect | undefined
): RasterHistoryPatch | null => {
  const request = planExtension(editor, node, writableBounds);
  return request
    ? (editor.rasterSurface?.extendSurface?.(request) ?? null)
    : null;
};

export const planExtension = (
  editor: Editor,
  node: ImageNodeDocument,
  writableBounds?: RasterRect
) => {
  const runtime = editor.rasterSurface;
  const sourceBounds = {
    height: node.baseHeight ?? node.height,
    width: node.baseWidth ?? node.width,
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
  };
  const geometry = runtime?.getSurfaceGeometry?.(node.id, sourceBounds);

  if (
    !(runtime && geometry && writableBounds && runtime.extendSurface) ||
    containsRasterBounds(geometry.bounds, writableBounds)
  ) {
    return null;
  }

  const { bounds, pixelSize } = geometry;
  const scaleX = pixelSize.width / bounds.width;
  const scaleY = pixelSize.height / bounds.height;
  const left = Math.ceil(Math.max(0, bounds.x - writableBounds.x) * scaleX);
  const top = Math.ceil(Math.max(0, bounds.y - writableBounds.y) * scaleY);
  const right = Math.ceil(
    Math.max(
      0,
      writableBounds.x + writableBounds.width - (bounds.x + bounds.width)
    ) * scaleX
  );
  const bottom = Math.ceil(
    Math.max(
      0,
      writableBounds.y + writableBounds.height - (bounds.y + bounds.height)
    ) * scaleY
  );
  const width = pixelSize.width + left + right;
  const height = pixelSize.height + top + bottom;

  return {
    bounds: {
      height: height / scaleY,
      width: width / scaleX,
      x: bounds.x - left / scaleX,
      y: bounds.y - top / scaleY,
    },
    pixelSize: { height, width },
    sourceBounds,
    targetId: node.id,
  };
};

export const containsRasterBounds = (outer: RasterRect, inner: RasterRect) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;
