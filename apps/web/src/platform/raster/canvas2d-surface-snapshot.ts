import {
  incrementPerfCounter,
  PERF_COUNTERS,
  PERF_SPANS,
  recordPerfSpan,
} from "@punchpress/engine";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";
import { getCanvas2dRasterDisplay } from "./canvas2d-raster-display";
import type { RasterBox, SurfaceRecord } from "./canvas2d-raster-runtime-types";

export const getPerfNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

const restoreCommittedPixels = ({
  context,
  height,
  patches,
  source,
  width,
}: {
  context: CanvasRenderingContext2D;
  height: number;
  patches: readonly {
    canvas: HTMLCanvasElement;
    region: RasterBox;
  }[];
  source: RasterBox;
  width: number;
}) => {
  const scaleX = width / source.width;
  const scaleY = height / source.height;

  for (const patch of patches) {
    const left = Math.max(source.x, patch.region.x);
    const top = Math.max(source.y, patch.region.y);
    const right = Math.min(
      source.x + source.width,
      patch.region.x + patch.region.width
    );
    const bottom = Math.min(
      source.y + source.height,
      patch.region.y + patch.region.height
    );

    if (right <= left || bottom <= top) {
      continue;
    }

    const destinationX = (left - source.x) * scaleX;
    const destinationY = (top - source.y) * scaleY;
    const destinationWidth = (right - left) * scaleX;
    const destinationHeight = (bottom - top) * scaleY;

    context.clearRect(
      destinationX,
      destinationY,
      destinationWidth,
      destinationHeight
    );
    context.drawImage(
      patch.canvas,
      left - patch.region.x,
      top - patch.region.y,
      right - left,
      bottom - top,
      destinationX,
      destinationY,
      destinationWidth,
      destinationHeight
    );
  }
};

export const snapshotSurfaceRecordAsync = async ({
  capabilities,
  record,
  pixels,
  region: requested,
  sourceBounds,
}: {
  capabilities: Canvas2dRasterCapabilities;
  record: SurfaceRecord;
  pixels?: RasterBox;
  region: RasterBox;
  sourceBounds?: RasterBox;
}) => {
  const presentation = record.presentation;
  const display = getCanvas2dRasterDisplay(presentation, sourceBounds);
  const scaleX = presentation.canvas.width / display.width;
  const scaleY = presentation.canvas.height / display.height;
  const region = pixels
    ? {
        x: display.x + pixels.x / scaleX,
        y: display.y + pixels.y / scaleY,
        width: pixels.width / scaleX,
        height: pixels.height / scaleY,
      }
    : requested;
  const width =
    pixels?.width ??
    Math.max(
      1,
      Math.ceil((region.width / display.width) * presentation.canvas.width)
    );
  const height =
    pixels?.height ??
    Math.max(
      1,
      Math.ceil((region.height / display.height) * presentation.canvas.height)
    );
  const sourceX = pixels?.x ?? (region.x - display.x) * scaleX;
  const sourceY = pixels?.y ?? (region.y - display.y) * scaleY;
  const isFullSurface =
    sourceX === 0 &&
    sourceY === 0 &&
    width === presentation.canvas.width &&
    height === presentation.canvas.height;
  const uncommittedPatches = record.surface.getUncommittedPatches();
  const pixelVersionAtStart = record.pixelVersion;
  const cacheKey = `${pixelVersionAtStart}:${sourceX}:${sourceY}:${width}:${height}:${region.x}:${region.y}:${region.width}:${region.height}:${Boolean(pixels)}`;

  if (uncommittedPatches.length === 0) {
    if (record.cachedSnapshot?.key === cacheKey) {
      return record.cachedSnapshot.result;
    }

    if (record.pendingSnapshot?.key === cacheKey) {
      return await record.pendingSnapshot.promise;
    }
  }

  const encodePromise = (async () => {
    const canvas =
      isFullSurface && uncommittedPatches.length === 0
        ? presentation.canvas
        : capabilities.createCanvas(width, height);

    if (canvas !== presentation.canvas) {
      const context = requireCanvas2dContext(canvas);

      context.drawImage(
        presentation.canvas,
        sourceX,
        sourceY,
        width,
        height,
        0,
        0,
        width,
        height
      );
      restoreCommittedPixels({
        context,
        height,
        patches: uncommittedPatches,
        source: { height, width, x: sourceX, y: sourceY },
        width,
      });
    }

    const encodeStartedAt = getPerfNow();
    incrementPerfCounter(PERF_COUNTERS.rasterSurfaceEncodeCount);
    const src = await capabilities.encodeCanvas(canvas);
    const encodeEndedAt = getPerfNow();

    recordPerfSpan({
      depth: 0,
      durationMs: encodeEndedAt - encodeStartedAt,
      endMs: encodeEndedAt,
      label: PERF_SPANS.rasterSurfaceEncode,
      startMs: encodeStartedAt,
    });

    const result = {
      ...(pixels ? { bounds: region } : {}),
      height: region.height,
      pixelHeight: height,
      pixelWidth: width,
      src,
      width: region.width,
    };

    if (
      uncommittedPatches.length === 0 &&
      record.pixelVersion === pixelVersionAtStart
    ) {
      record.cachedSnapshot = { key: cacheKey, result };
    }

    return result;
  })();

  if (uncommittedPatches.length === 0) {
    record.pendingSnapshot = { key: cacheKey, promise: encodePromise };
  }

  try {
    return await encodePromise;
  } finally {
    if (record.pendingSnapshot?.promise === encodePromise) {
      record.pendingSnapshot = null;
    }
  }
};
