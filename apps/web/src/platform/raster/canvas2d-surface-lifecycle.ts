import {
  incrementPerfCounter,
  PERF_COUNTERS,
  PERF_SPANS,
  type RasterPresentationListener,
  recordPerfSpan,
} from "@punchpress/engine";
import type { Canvas2dBrushTipCache } from "./brush-tip-cache";
import { getPixelRegion, getSurfaceToPixels } from "./canvas2d-pixel-rect";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";
import type {
  EnsureCanvas2dRasterSurfaceInput,
  RasterBox,
  SurfaceRecord,
} from "./canvas2d-raster-runtime-types";
import { createCanvas2dRasterSurface } from "./canvas2d-raster-surface";
import { getPerfNow } from "./canvas2d-surface-snapshot";

export const getSurfaceKey = ({
  bounds,
  height,
  src,
  width,
}: EnsureCanvas2dRasterSurfaceInput) =>
  `${width}:${height}:${bounds?.x ?? 0}:${bounds?.y ?? 0}:${src}`;

export const drawHighQualityResample = (
  capabilities: Canvas2dRasterCapabilities,
  source: HTMLCanvasElement,
  target: HTMLCanvasElement
) => {
  let current = source;
  const targetWidth = target.width;
  const targetHeight = target.height;
  const targetContext = requireCanvas2dContext(target);
  const supportsQuality = "imageSmoothingQuality" in targetContext;

  if (!supportsQuality) {
    while (
      current.width / 2 > targetWidth ||
      current.height / 2 > targetHeight
    ) {
      const width = Math.max(targetWidth, Math.floor(current.width / 2));
      const height = Math.max(targetHeight, Math.floor(current.height / 2));
      const intermediate = capabilities.createCanvas(width, height);
      const context = requireCanvas2dContext(intermediate);

      context.imageSmoothingEnabled = true;
      context.drawImage(
        current,
        0,
        0,
        current.width,
        current.height,
        0,
        0,
        width,
        height
      );
      current = intermediate;
    }
  }

  targetContext.imageSmoothingEnabled = true;

  if (supportsQuality) {
    targetContext.imageSmoothingQuality = "high";
  }

  targetContext.drawImage(
    current,
    0,
    0,
    current.width,
    current.height,
    0,
    0,
    targetWidth,
    targetHeight
  );
};

export const prepareSurface = async (
  input: EnsureCanvas2dRasterSurfaceInput,
  capabilities: Canvas2dRasterCapabilities,
  brushTipCache: Canvas2dBrushTipCache,
  notifyPresentationChanged: RasterPresentationListener,
  onPixelsMutated: (region: RasterBox) => void
): Promise<SurfaceRecord> => {
  const canvas = capabilities.createCanvas(input.width, input.height);
  const context = requireCanvas2dContext(canvas);
  const src = input.src ?? "";
  const bounds = input.bounds ?? {
    height: input.height,
    width: input.width,
    x: 0,
    y: 0,
  };
  const sourceBounds = input.sourceBounds ?? {
    height: bounds.height,
    width: bounds.width,
    x: bounds.x,
    y: bounds.y,
  };

  if (src) {
    const decodeStartedAt = getPerfNow();
    incrementPerfCounter(PERF_COUNTERS.rasterSurfaceDecodeCount);
    const image = await capabilities.decodeImage(src);
    const decodeEndedAt = getPerfNow();

    recordPerfSpan({
      depth: 0,
      durationMs: decodeEndedAt - decodeStartedAt,
      endMs: decodeEndedAt,
      label: PERF_SPANS.rasterSurfaceDecode,
      startMs: decodeStartedAt,
    });

    const scaleX = input.width / bounds.width;
    const scaleY = input.height / bounds.height;

    context.drawImage(
      image,
      (sourceBounds.x - bounds.x) * scaleX,
      (sourceBounds.y - bounds.y) * scaleY,
      sourceBounds.width * scaleX,
      sourceBounds.height * scaleY
    );
  }

  return {
    cachedSnapshot: null,
    decodedFromSource: Boolean(src),
    contentPixels:
      getPixelRegion(
        getSurfaceToPixels(canvas, bounds),
        sourceBounds,
        canvas
      ) ?? undefined,
    key: getSurfaceKey(input),
    pendingSnapshot: null,
    pixelVersion: 0,
    presentation: {
      canvas,
      height: bounds.height,
      sourceBounds: { ...sourceBounds },
      width: bounds.width,
      x: bounds.x,
      y: bounds.y,
    },
    source: src,
    surface: createCanvas2dRasterSurface(
      canvas,
      capabilities,
      notifyPresentationChanged,
      brushTipCache,
      onPixelsMutated
    ),
  };
};
