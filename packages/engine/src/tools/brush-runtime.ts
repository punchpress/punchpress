import type { ImageNodeDocument } from "@punchpress/punch-schema";
import { incrementPerfCounter } from "../document/perf/perf-hooks";
import { PERF_COUNTERS } from "../document/perf/perf-labels";
import type { RasterRect } from "../raster/contracts";

export const TRANSPARENT_1PX_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

export const getNow = () => {
  return typeof performance === "undefined" ? Date.now() : performance.now();
};

export const hasRasterRuntime = () => {
  return typeof document !== "undefined";
};

export const canScheduleRasterFrame = () => {
  return typeof window !== "undefined";
};

export const createCanvas = (width: number, height: number) => {
  if (!hasRasterRuntime()) {
    return null;
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
};

export const getRasterCanvasBounds = (
  node: Pick<
    ImageNodeDocument,
    "baseHeight" | "baseWidth" | "baseX" | "baseY" | "height" | "width"
  >,
  sourceRect: RasterRect | null = null
): RasterRect => {
  if (sourceRect) {
    return sourceRect;
  }

  const baseX = node.baseX ?? 0;
  const baseY = node.baseY ?? 0;
  const minX = Math.min(0, baseX);
  const minY = Math.min(0, baseY);
  const maxX = Math.max(node.width, baseX + (node.baseWidth ?? node.width));
  const maxY = Math.max(node.height, baseY + (node.baseHeight ?? node.height));

  return {
    height: Math.max(1, Math.ceil(maxY) - Math.floor(minY)),
    width: Math.max(1, Math.ceil(maxX) - Math.floor(minX)),
    x: Math.floor(minX),
    y: Math.floor(minY),
  };
};

export interface LoadedRasterCanvas {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D | null;
  offset: RasterRect;
}

export const loadImageToCanvas = (
  node: Pick<
    ImageNodeDocument,
    "baseHeight" | "baseWidth" | "baseX" | "baseY" | "height" | "src" | "width"
  >,
  sourceRect: RasterRect | null = null
): Promise<LoadedRasterCanvas | null> => {
  const bounds = getRasterCanvasBounds(node, sourceRect);
  const canvas = createCanvas(bounds.width, bounds.height);

  if (!canvas) {
    return Promise.resolve(null);
  }

  const context = canvas.getContext("2d", { willReadFrequently: true });

  const src = node.src;

  if (!(context && src)) {
    return Promise.resolve({ canvas, context, offset: bounds });
  }

  return new Promise((resolve) => {
    const image = new Image();

    image.addEventListener("error", () => {
      resolve({ canvas, context, offset: bounds });
    });
    image.addEventListener("load", () => {
      context.clearRect(0, 0, canvas.width, canvas.height);

      context.drawImage(
        image,
        (node.baseX ?? 0) - bounds.x,
        (node.baseY ?? 0) - bounds.y,
        node.baseWidth ?? node.width,
        node.baseHeight ?? node.height
      );

      resolve({ canvas, context, offset: bounds });
    });

    image.src = src;
  });
};

export const createTransparentImageDataUrl = (
  width: number,
  height: number
) => {
  const canvas = createCanvas(width, height);

  if (!canvas) {
    return "";
  }

  incrementPerfCounter(PERF_COUNTERS.rasterSurfaceSyncEncodeCount);
  return canvas.toDataURL("image/png");
};

export const requestRasterFrame = (callback: FrameRequestCallback) => {
  if (!canScheduleRasterFrame()) {
    callback(getNow());
    return 0;
  }

  return window.requestAnimationFrame(callback);
};

export const cancelRasterFrame = (frameId: number) => {
  if (!(frameId && canScheduleRasterFrame())) {
    return;
  }

  window.cancelAnimationFrame(frameId);
};

export const dispatchRasterEvent = (eventName: string) => {
  if (!canScheduleRasterFrame()) {
    return;
  }

  window.dispatchEvent(new Event(eventName));
};
