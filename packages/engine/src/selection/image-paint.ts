import type { ImageNodeDocument } from "@punchpress/punch-schema";
import { decodePngDataUrl, getAlphaChannel } from "../appearance";
import type { Editor } from "../editor";
import { getImageNodeBounds, getNodeLocalPoint, type Point } from "../nodes";
import type { RasterRect } from "../raster";

const sourceAlpha = new WeakMap<
  ImageNodeDocument,
  ReturnType<typeof getAlphaChannel> | null
>();

export const isImagePaintedAt = (
  editor: Editor,
  node: ImageNodeDocument,
  point: Point
) => {
  const local = getNodeLocalPoint(node, getImageNodeBounds(node), point);
  if (
    local.x < 0 ||
    local.y < 0 ||
    local.x >= node.width ||
    local.y >= node.height
  ) {
    return false;
  }

  const source = {
    height: node.baseHeight ?? node.height,
    width: node.baseWidth ?? node.width,
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
  };
  const runtime = editor.rasterSurface;
  const canvas = runtime?.getPresentation?.(node.id)?.canvas;
  const context = canvas?.getContext("2d");
  if (canvas && context) {
    const bounds =
      runtime?.getSurfaceGeometry?.(node.id, source)?.bounds ?? source;
    const pixel = pixelAt(local, bounds, canvas);
    if (!pixel) return false;
    try {
      return context.getImageData(pixel.x, pixel.y, 1, 1).data[3] > 0;
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "SecurityError")) {
        throw error;
      }
    }
  }

  let alpha = sourceAlpha.get(node);
  if (alpha === undefined) {
    const pixels = decodePngDataUrl(node.src);
    alpha = pixels && getAlphaChannel(pixels);
    sourceAlpha.set(node, alpha);
  }
  if (!alpha) return true;
  const pixel = pixelAt(local, source, alpha);
  return !!pixel && alpha.data[pixel.y * alpha.width + pixel.x] > 0;
};

const pixelAt = (
  local: Point,
  bounds: RasterRect,
  size: { width: number; height: number }
) => {
  const x = Math.floor(((local.x - bounds.x) * size.width) / bounds.width);
  const y = Math.floor(((local.y - bounds.y) * size.height) / bounds.height);
  return x >= 0 && y >= 0 && x < size.width && y < size.height
    ? { x, y }
    : null;
};
