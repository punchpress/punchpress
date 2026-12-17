import type { Editor } from "@punchpress/engine";
import type { ImageNodeDocument } from "@punchpress/punch-schema";
import {
  type Canvas2dRasterPresentation,
  getCanvas2dRasterDisplay,
} from "../raster/canvas2d-raster-display";

type Size = { width: number; height: number };
type Frame = Size & { x: number; y: number };

const fitTrace = ({ width, height }: Size, limit: number) => {
  const scale = Math.min(1, limit / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
};

export const traceWindow = (
  node: Pick<
    ImageNodeDocument,
    "baseX" | "baseY" | "baseWidth" | "baseHeight" | "width" | "height"
  >,
  presentation?: Canvas2dRasterPresentation | null
) => {
  const base = {
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
    width: node.baseWidth ?? node.width,
    height: node.baseHeight ?? node.height,
  };
  const display = presentation
    ? getCanvas2dRasterDisplay(presentation, base)
    : base;
  const size = fitTrace(node, 4096);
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

export interface TraceSource extends Size {
  bitmap: ImageBitmap;
  frame: Frame;
}

export const readTraceSource = async (
  editor: Editor,
  node: ImageNodeDocument
): Promise<TraceSource> => {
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
  return {
    ...traceWindow(node, presentation),
    bitmap: await createImageBitmap(source),
  };
};
