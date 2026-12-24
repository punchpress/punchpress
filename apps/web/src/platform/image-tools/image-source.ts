import type { Editor } from "@punchpress/engine";
import type { ImageNodeDocument } from "@punchpress/punch-schema";
import {
  type Canvas2dRasterPresentation,
  getCanvas2dRasterDisplay,
} from "../raster/canvas2d-raster-display";

const TOOL_EDGE = 4096;

export type Size = { width: number; height: number };
type Frame = Size & { x: number; y: number };

export const fitWithin = ({ width, height }: Size, limit: number): Size => {
  const scale = Math.min(1, limit / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
};

type ImageGeometry = Pick<
  ImageNodeDocument,
  "baseX" | "baseY" | "baseWidth" | "baseHeight" | "width" | "height"
>;

const imageDisplay = (
  node: ImageGeometry,
  presentation?: Canvas2dRasterPresentation | null
): Frame => {
  const base = {
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
    width: node.baseWidth ?? node.width,
    height: node.baseHeight ?? node.height,
  };
  return presentation ? getCanvas2dRasterDisplay(presentation, base) : base;
};

export const traceWindow = (
  node: ImageGeometry,
  presentation?: Canvas2dRasterPresentation | null,
  size = fitWithin(node, TOOL_EDGE)
) => {
  const display = imageDisplay(node, presentation);
  const sx = size.width / node.width;
  const sy = size.height / node.height;
  return {
    ...size,
    frame: {
      x: display.x * sx,
      y: display.y * sy,
      width: display.width * sx,
      height: display.height * sy,
    },
  };
};

export const nativeSize = (
  node: ImageGeometry,
  pixels: Size,
  presentation?: Canvas2dRasterPresentation | null
): Size => {
  const display = imageDisplay(node, presentation);
  return {
    width: Math.max(1, Math.round((node.width * pixels.width) / display.width)),
    height: Math.max(
      1,
      Math.round((node.height * pixels.height) / display.height)
    ),
  };
};

export interface ImageSource extends Size {
  bitmap: ImageBitmap;
  frame: Frame;
}

export const readImageSource = async (
  editor: Editor,
  node: ImageNodeDocument
): Promise<ImageSource & { native: Size }> => {
  const presentation = editor.rasterSurface?.getPresentation?.(node.id);
  let source: HTMLImageElement | HTMLCanvasElement;
  if (presentation) {
    source = presentation.canvas;
  } else {
    if (!node.src) throw new Error("No image pixels available.");
    source = new Image();
    source.src = node.src;
    await source.decode();
  }
  const bitmap = await createImageBitmap(source);
  return {
    ...traceWindow(node, presentation),
    bitmap,
    native: nativeSize(node, bitmap, presentation),
  };
};

export const scaleSource = (source: ImageSource, size: Size): ImageSource => {
  const sx = size.width / source.width;
  const sy = size.height / source.height;
  const { frame } = source;
  return {
    bitmap: source.bitmap,
    ...size,
    frame: {
      x: frame.x * sx,
      y: frame.y * sy,
      width: frame.width * sx,
      height: frame.height * sy,
    },
  };
};

const snap = (start: number, end: number, limit: number) => {
  const from = Math.abs(start) < 1 ? 0 : start;
  const to = Math.abs(end - limit) < 1 ? limit : end;
  return [from, to - from] as const;
};

export const snapEdges = <Source extends Size & { frame: Frame }>(
  source: Source
): Source => {
  const { x, y, width, height } = source.frame;
  const [left, across] = snap(x, x + width, source.width);
  const [top, down] = snap(y, y + height, source.height);
  return {
    ...source,
    frame: { x: left, y: top, width: across, height: down },
  };
};

export const drawSource = ({ bitmap, frame, width, height }: ImageSource) => {
  const context = new OffscreenCanvas(width, height).getContext("2d");
  if (!context) throw new Error("Could not read image pixels.");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, frame.x, frame.y, frame.width, frame.height);
  return context;
};
