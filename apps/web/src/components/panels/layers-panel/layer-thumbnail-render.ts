import type { Editor } from "@punchpress/engine";

export type LayerThumbnailPart = "content" | "mask" | "vectorMask";

// Pixel thumbnails stay canvases: encoding them to data URLs would run
// `toDataURL` on every raster or mask stroke commit.
export type LayerThumbnail = string | HTMLCanvasElement;

// Device pixels on the thumbnail's long side: the 18px slot at 2x.
const THUMBNAIL_PX = 36;

// One layer thumbnail (an SVG data URL or a pixel canvas), or null when there
// is nothing to draw. Images draw from their resident raster so painted pixels
// show before save.
export const renderLayerThumbnail = (
  editor: Editor,
  nodeId: string,
  part: LayerThumbnailPart
): LayerThumbnail | null => {
  if (part === "mask") {
    return renderMaskThumbnail(editor, nodeId);
  }

  if (part === "content" && editor.getNode(nodeId)?.type === "image") {
    const canvas = editor.rasterSurface?.getPresentation?.(nodeId)?.canvas;

    if (canvas) {
      return renderRasterThumbnail(canvas);
    }
  }

  const svg = editor.getLayerThumbnail(nodeId, part)?.svg;

  return svg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    : null;
};

const renderRasterThumbnail = (source: HTMLCanvasElement) => {
  const size = fitThumbnail(source.width, source.height);
  const canvas = createCanvas(size);

  canvas.getContext("2d")?.drawImage(source, 0, 0, size.width, size.height);
  return canvas;
};

// Grayscale, sampled straight from the mask plane at thumbnail size so a
// mask on a large image costs the same as a small one.
const renderMaskThumbnail = (editor: Editor, nodeId: string) => {
  const thumbnail = editor.getLayerThumbnail(nodeId, "mask");
  const mask = editor.getNode(nodeId)?.mask;

  if (!(thumbnail && mask)) {
    return null;
  }

  const { frame } = thumbnail;
  const plane = editor.getMaskPixels(nodeId);
  const size = fitThumbnail(frame.width, frame.height);
  const image = new ImageData(size.width, size.height);

  for (let row = 0; row < size.height; row += 1) {
    const y = Math.floor(frame.y + ((row + 0.5) * frame.height) / size.height);

    for (let column = 0; column < size.width; column += 1) {
      const x = Math.floor(
        frame.x + ((column + 0.5) * frame.width) / size.width
      );
      const value = plane
        ? samplePlane(plane, x, y, mask.outside)
        : mask.outside;
      const offset = (row * size.width + column) * 4;

      image.data[offset] = value;
      image.data[offset + 1] = value;
      image.data[offset + 2] = value;
      image.data[offset + 3] = 255;
    }
  }

  const canvas = createCanvas(size);

  canvas.getContext("2d")?.putImageData(image, 0, 0);
  return canvas;
};

const samplePlane = (
  plane: {
    bounds: { height: number; width: number; x: number; y: number };
    data: Uint8ClampedArray;
  },
  x: number,
  y: number,
  outside: number
) => {
  const column = x - plane.bounds.x;
  const row = y - plane.bounds.y;

  if (
    column < 0 ||
    row < 0 ||
    column >= plane.bounds.width ||
    row >= plane.bounds.height
  ) {
    return outside;
  }

  return plane.data[row * plane.bounds.width + column] ?? outside;
};

const fitThumbnail = (width: number, height: number) => {
  const scale = THUMBNAIL_PX / Math.max(width, height, 1);

  return {
    height: Math.max(1, Math.round(height * scale)),
    width: Math.max(1, Math.round(width * scale)),
  };
};

const createCanvas = ({ height, width }: { height: number; width: number }) => {
  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;
  return canvas;
};
