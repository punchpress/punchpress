import type { RasterDirtyRegion } from "@punchpress/engine";
import type { getNativeRasterViewportPresentation } from "./canvas-native-raster-presentation";

export type RasterViewportPresentation = NonNullable<
  ReturnType<typeof getNativeRasterViewportPresentation>
>;
type DrawingContext =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;
const buffers = new WeakMap<HTMLCanvasElement, OffscreenCanvas>();

export const drawRasterViewport = (
  canvas: HTMLCanvasElement | null,
  view: RasterViewportPresentation,
  source: CanvasImageSource,
  dirty?: RasterDirtyRegion
) => {
  const target = canvas?.getContext("2d");
  if (!target) {
    return;
  }
  if (!view.smooth) {
    drawExact(target, view, source);
    return;
  }

  const { backingWidth, backingHeight, sourceWidth, sourceHeight } = view;
  const reduce =
    sourceWidth > 2 * backingWidth || sourceHeight > 2 * backingHeight;
  const crop =
    reduce && view.touchesCrop
      ? getBuffer(
          target.canvas,
          Math.max(backingWidth, Math.ceil(sourceWidth / 2)),
          Math.max(backingHeight, Math.ceil(sourceHeight / 2))
        )
      : null;
  if (crop) {
    const context = crop.getContext("2d");
    if (!context) {
      return;
    }
    beginUpdate(context, view, dirty);
    context.imageSmoothingEnabled = true;
    sampleSource(context, view, source);
    context.restore();
  }

  beginUpdate(target, view, dirty);
  target.imageSmoothingQuality = reduce ? "medium" : "low";
  if (crop) {
    target.drawImage(crop, 0, 0, backingWidth, backingHeight);
  } else {
    sampleSource(target, view, source);
  }
  target.restore();
};

const drawExact = (
  target: CanvasRenderingContext2D,
  view: RasterViewportPresentation,
  source: CanvasImageSource
) => {
  const { backingWidth, backingHeight, destination } = view;
  const buffer = getBuffer(target.canvas, backingWidth, backingHeight);
  const context = buffer.getContext("2d");
  if (!context) {
    return;
  }

  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, backingWidth, backingHeight);
  context.drawImage(
    source,
    view.sourceX,
    view.sourceY,
    view.sourceWidth,
    view.sourceHeight,
    destination.x,
    destination.y,
    destination.width,
    destination.height
  );
  const bitmap = buffer.transferToImageBitmap();
  target.globalCompositeOperation = "copy";
  target.drawImage(bitmap, 0, 0);
  target.globalCompositeOperation = "source-over";
  bitmap.close();
};

const getBuffer = (
  canvas: HTMLCanvasElement,
  width: number,
  height: number
) => {
  const current = buffers.get(canvas);
  if (current?.width === width && current.height === height) {
    return current;
  }
  const buffer = new OffscreenCanvas(width, height);
  buffers.set(canvas, buffer);
  return buffer;
};

const sampleSource = (
  context: DrawingContext,
  view: RasterViewportPresentation,
  source: CanvasImageSource
) => {
  context.drawImage(
    source,
    view.sourceX,
    view.sourceY,
    view.sourceWidth,
    view.sourceHeight,
    0,
    0,
    context.canvas.width,
    context.canvas.height
  );
};

const beginUpdate = (
  context: DrawingContext,
  view: RasterViewportPresentation,
  dirty?: RasterDirtyRegion
) => {
  context.save();
  context.globalCompositeOperation = "copy";
  if (!dirty) {
    return;
  }
  const { sourceX, sourceY, sourceWidth, sourceHeight } = view;
  const sx = context.canvas.width / sourceWidth;
  const sy = context.canvas.height / sourceHeight;
  const filterRadius = 2;
  const x = Math.floor((dirty.x - sourceX) * sx) - filterRadius;
  const y = Math.floor((dirty.y - sourceY) * sy) - filterRadius;
  const right =
    Math.ceil((dirty.x + dirty.width - sourceX) * sx) + filterRadius;
  const bottom =
    Math.ceil((dirty.y + dirty.height - sourceY) * sy) + filterRadius;
  context.beginPath();
  context.rect(x, y, right - x, bottom - y);
  context.clip();
};

export const getPresentationKey = (
  presentation: ReturnType<typeof getNativeRasterViewportPresentation>
) => {
  if (!presentation) {
    return "none";
  }

  return [
    presentation.smooth,
    presentation.touchesCrop,
    presentation.backingHeight,
    presentation.backingWidth,
    presentation.bounds.height,
    presentation.bounds.width,
    presentation.bounds.x,
    presentation.bounds.y,
    presentation.destination.height,
    presentation.destination.width,
    presentation.destination.x,
    presentation.destination.y,
    presentation.sourceHeight,
    presentation.sourceWidth,
    presentation.sourceX,
    presentation.sourceY,
  ].join(":");
};
