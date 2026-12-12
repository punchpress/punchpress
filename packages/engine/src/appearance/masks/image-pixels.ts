import type { ImageNodeDocument, NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { RasterHistoryPatch, RasterRect } from "../../raster/contracts";
import {
  decodePngBytes,
  decodePngDataUrl,
  encodePngDataUrl,
  type RgbaPixels,
} from "./mask-png";

// An image's straight RGBA pixels and the node-local rect they cover.
export interface ImagePixels extends RgbaPixels {
  bounds: RasterRect;
}

const getSourceBounds = (node: ImageNodeDocument): RasterRect => ({
  height: node.baseHeight ?? node.height,
  width: node.baseWidth ?? node.width,
  x: node.baseX ?? 0,
  y: node.baseY ?? 0,
});

// The resident surface when there is one (it holds unsaved strokes);
// otherwise the image's PNG. Fully transparent resident pixels take their
// color from the PNG where it lines up, since Canvas2D stores premultiplied
// color and loses it.
export const readImagePixels = (
  editor: Editor,
  node: ImageNodeDocument
): ImagePixels | null => {
  const source = decodePngDataUrl(node.src);
  const sourceBounds = getSourceBounds(node);
  const resident = editor.rasterSurface?.readSurfacePixels?.(node.id) ?? null;
  const geometry = resident
    ? editor.rasterSurface?.getSurfaceGeometry?.(node.id, sourceBounds)
    : null;

  if (!(resident && geometry)) {
    return source && { ...source, bounds: sourceBounds };
  }

  const pixels = { ...resident, bounds: geometry.bounds };

  if (source) {
    restoreTransparentColor(pixels, { ...source, bounds: sourceBounds });
  }

  return pixels;
};

// For images `readImagePixels` cannot read synchronously (a JPEG, or a host
// URL, with no resident surface). PNG bytes decode in JS, keeping color
// under transparent pixels; other formats go to the browser's decoder. Null
// when nothing can decode the image or it fails to load.
export const decodeImagePixels = async (
  node: ImageNodeDocument
): Promise<ImagePixels | null> => {
  if (!node.src) {
    return null;
  }

  try {
    const bytes = await (await fetch(node.src)).arrayBuffer();
    const pixels =
      decodePngBytes(new Uint8Array(bytes)) ?? (await decodeWithBrowser(bytes));

    return pixels && { ...pixels, bounds: getSourceBounds(node) };
  } catch {
    return null;
  }
};

const decodeWithBrowser = async (
  bytes: ArrayBuffer
): Promise<RgbaPixels | null> => {
  if (
    typeof createImageBitmap !== "function" ||
    typeof OffscreenCanvas !== "function"
  ) {
    return null;
  }

  const bitmap = await createImageBitmap(new Blob([bytes]), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const { height, width } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext("2d");

  context?.drawImage(bitmap, 0, 0);
  bitmap.close();
  const image = context?.getImageData(0, 0, width, height);

  return image ? { data: image.data, height, width } : null;
};

// Writes pixels covering the same rect `readImagePixels` returned. Resident
// surfaces swap in place and return the undo effect; headless images get a
// new PNG in the same history step.
export const writeImagePixels = (
  editor: Editor,
  node: ImageNodeDocument,
  pixels: ImagePixels
): RasterHistoryPatch | null => {
  const patch =
    editor.rasterSurface?.writeSurfacePixels?.(node.id, pixels.data) ?? null;

  if (patch) {
    return patch;
  }

  editor.getState().updateNodeById(node.id, (current: NodeDocument) => ({
    ...current,
    mimeType: "image/png",
    pixelHeight: pixels.height,
    pixelWidth: pixels.width,
    src: encodePngDataUrl(pixels),
  }));
  return null;
};

// Pixel (column, row) of `pixels`, in node-local units.
export const getPixelToLocal = ({ bounds, height, width }: ImagePixels) => ({
  a: bounds.width / width,
  b: 0,
  c: 0,
  d: bounds.height / height,
  e: bounds.x,
  f: bounds.y,
});

const restoreTransparentColor = (target: ImagePixels, source: ImagePixels) => {
  const scaleX = target.width / target.bounds.width;
  const scaleY = target.height / target.bounds.height;
  const offsetX = (source.bounds.x - target.bounds.x) * scaleX;
  const offsetY = (source.bounds.y - target.bounds.y) * scaleY;

  if (
    source.width !== Math.round(source.bounds.width * scaleX) ||
    source.height !== Math.round(source.bounds.height * scaleY) ||
    !Number.isInteger(offsetX) ||
    !Number.isInteger(offsetY)
  ) {
    return;
  }

  for (let row = 0; row < source.height; row += 1) {
    const targetRow = row + offsetY;

    if (targetRow < 0 || targetRow >= target.height) {
      continue;
    }

    for (let column = 0; column < source.width; column += 1) {
      const targetColumn = column + offsetX;

      if (targetColumn < 0 || targetColumn >= target.width) {
        continue;
      }

      const to = (targetRow * target.width + targetColumn) * 4;
      const from = (row * source.width + column) * 4;

      if (target.data[to + 3] === 0) {
        target.data[to] = source.data[from];
        target.data[to + 1] = source.data[from + 1];
        target.data[to + 2] = source.data[from + 2];
      }
    }
  }
};
