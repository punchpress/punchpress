import type { Editor } from "@punchpress/engine";
import { renderImageThumbnail } from "./image-thumbnail";
import { createCanvas, fitThumbnail } from "./thumbnail-canvas";

export type LayerThumbnailPart = "content" | "mask" | "vectorMask";

export type LayerThumbnail = string | HTMLCanvasElement;

export const renderLayerThumbnail = (
  editor: Editor,
  nodeId: string,
  part: LayerThumbnailPart
): LayerThumbnail | null | Promise<LayerThumbnail | null> => {
  if (part === "mask") {
    return renderMaskThumbnail(editor, nodeId);
  }

  const node = editor.nodes.get(nodeId);

  if (part === "content" && node?.type === "image") {
    return renderImageThumbnail(editor, node);
  }

  const svg = editor.document.getLayerThumbnail(nodeId, part)?.svg;

  return svg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    : null;
};

const renderMaskThumbnail = (editor: Editor, nodeId: string) => {
  const thumbnail = editor.document.getLayerThumbnail(nodeId, "mask");
  const node = editor.nodes.get(nodeId);
  const mask = node && "mask" in node ? node.mask : null;

  if (!(thumbnail && mask)) {
    return null;
  }

  const { frame } = thumbnail;
  const plane = editor.appearance.masks.getPixels(nodeId);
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
