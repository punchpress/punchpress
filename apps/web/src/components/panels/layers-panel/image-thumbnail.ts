import type { Editor } from "@punchpress/engine";
import type { ImageNodeDocument } from "@punchpress/punch-schema";
import { getCanvas2dRasterDisplay } from "../../../platform/raster/canvas2d-raster-display";
import {
  createCanvas,
  fitThumbnail,
  type ThumbnailSize,
} from "./thumbnail-canvas";

// Decoded sources kept for rows that scroll back; each is at most
// MAX_DECODE_PX on its long side, whatever the source's size.
const MAX_DECODES = 32;
const MAX_DECODE_PX = 512;

const decodes = new Map<string, Promise<ImageBitmap | null>>();

interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

// The image's crop window at thumbnail size: from its resident surface when
// one exists (painted pixels show before save), otherwise from a downscaled
// decode of its source.
export const renderImageThumbnail = (
  editor: Editor,
  node: ImageNodeDocument
) => {
  const size = fitThumbnail(node.width, node.height);
  const base = {
    height: node.baseHeight ?? node.height,
    width: node.baseWidth ?? node.width,
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
  };
  const presentation = editor.rasterSurface?.getPresentation?.(node.id);

  if (presentation) {
    return drawWindow(
      presentation.canvas,
      getCanvas2dRasterDisplay(presentation, base),
      node,
      size
    );
  }

  if (!node.src) {
    return null;
  }

  const scale = size.width / node.width;

  return decode(node.src, base.width * scale, base.height * scale).then(
    (bitmap) => (bitmap ? drawWindow(bitmap, base, node, size) : null)
  );
};

// Draws `source`, placed at `display` in the node's local space, clipped to
// the crop window (0, 0, width, height).
const drawWindow = (
  source: CanvasImageSource,
  display: Rect,
  node: { height: number; width: number },
  size: ThumbnailSize
) => {
  const canvas = createCanvas(size);
  const scaleX = size.width / node.width;
  const scaleY = size.height / node.height;

  canvas
    .getContext("2d")
    ?.drawImage(
      source,
      display.x * scaleX,
      display.y * scaleY,
      display.width * scaleX,
      display.height * scaleY
    );
  return canvas;
};

const decode = (src: string, width: number, height: number) => {
  const fit = Math.min(1, MAX_DECODE_PX / Math.max(width, height, 1));
  const resizeWidth = Math.max(1, Math.round(width * fit));
  const resizeHeight = Math.max(1, Math.round(height * fit));
  const key = `${resizeWidth}x${resizeHeight}:${src}`;
  const cached = decodes.get(key);

  if (cached) {
    decodes.delete(key);
    decodes.set(key, cached);
    return cached;
  }

  const options = {
    resizeHeight,
    resizeQuality: "medium" as const,
    resizeWidth,
  };
  const pending = fetch(src)
    .then((response) => response.blob())
    .then((blob) => createImageBitmap(blob, options))
    .catch(() => decodeElement(src, options))
    .catch(() => null);

  decodes.set(key, pending);

  for (const oldest of decodes.keys()) {
    if (decodes.size <= MAX_DECODES) {
      break;
    }

    decodes.delete(oldest);
  }

  return pending;
};

// Sources fetch cannot read (another origin) still decode through an element.
const decodeElement = async (src: string, options: ImageBitmapOptions) => {
  const image = new Image();

  image.src = src;
  await image.decode();
  return await createImageBitmap(image, options);
};
