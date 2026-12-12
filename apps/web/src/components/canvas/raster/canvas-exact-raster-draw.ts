import type { getNativeRasterViewportPresentation } from "./canvas-native-raster-presentation";

export type ExactRasterPresentation = NonNullable<
  ReturnType<typeof getNativeRasterViewportPresentation>
>;

const exactRasterBuffers = new WeakMap<HTMLCanvasElement, OffscreenCanvas>();

const getExactRasterBuffer = (
  canvas: HTMLCanvasElement,
  presentation: ExactRasterPresentation
) => {
  const current = exactRasterBuffers.get(canvas);

  if (
    current?.height === presentation.backingHeight &&
    current.width === presentation.backingWidth
  ) {
    return current;
  }

  const buffer = new OffscreenCanvas(
    presentation.backingWidth,
    presentation.backingHeight
  );

  exactRasterBuffers.set(canvas, buffer);
  return buffer;
};

export const drawExactRaster = (
  canvas: HTMLCanvasElement | null,
  presentation: ExactRasterPresentation,
  source: CanvasImageSource
) => {
  if (!canvas) {
    return;
  }

  const buffer = getExactRasterBuffer(canvas, presentation);
  const context = buffer.getContext("2d");

  if (!context) {
    return;
  }

  context.resetTransform();
  context.clearRect(0, 0, buffer.width, buffer.height);
  context.imageSmoothingEnabled = false;
  context.drawImage(
    source,
    presentation.sourceX,
    presentation.sourceY,
    presentation.sourceWidth,
    presentation.sourceHeight,
    presentation.destination.x,
    presentation.destination.y,
    presentation.destination.width,
    presentation.destination.height
  );

  if (canvas.height !== presentation.backingHeight) {
    canvas.height = presentation.backingHeight;
  }
  if (canvas.width !== presentation.backingWidth) {
    canvas.width = presentation.backingWidth;
  }
  const presentationContext = canvas.getContext("2d");

  if (!presentationContext) {
    return;
  }

  const bitmap = buffer.transferToImageBitmap();

  presentationContext.globalCompositeOperation = "copy";
  presentationContext.drawImage(bitmap, 0, 0);
  presentationContext.globalCompositeOperation = "source-over";
  bitmap.close();
};

export const getPresentationKey = (
  presentation: ReturnType<typeof getNativeRasterViewportPresentation>
) => {
  if (!presentation) {
    return "none";
  }

  return [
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
