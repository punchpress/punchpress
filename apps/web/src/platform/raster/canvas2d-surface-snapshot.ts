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
import { applyRasterPatches } from "./canvas2d-raster-patches";
import type {
  Canvas2dRasterRuntime,
  RasterBox,
  SurfaceRecord,
} from "./canvas2d-raster-runtime-types";

export const getPerfNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

export const createCanvas2dSnapshots = (
  capabilities: Canvas2dRasterCapabilities,
  records: ReadonlyMap<string, SurfaceRecord>
): Pick<Canvas2dRasterRuntime, "snapshotSurface" | "snapshotSurfaceAsync"> => ({
  snapshotSurface: (id, sourceBounds) => {
    const record = records.get(id);
    if (!record) return null;
    const snapshot = prepareSnapshot(
      record,
      sourceBounds,
      record.contentPixels
    );
    const result =
      snapshot.cached ?? encodeClipboardPngSync(capabilities, snapshot);
    return { ...result, bounds: snapshot.region };
  },
  snapshotSurfaceAsync: async (id, region, sourceBounds, purpose) => {
    const record = records.get(id);
    if (!record) return null;
    const pixels = purpose === "document" ? record.contentPixels : undefined;
    const snapshot = prepareSnapshot(record, sourceBounds, pixels, region);
    const { cached, key } = snapshot;
    if (cached) return cached;
    if (record.pendingSnapshot?.key === key)
      return await record.pendingSnapshot.promise;

    const canvas = snapshot.getCanvas(capabilities);
    const start = getPerfNow();
    incrementPerfCounter(PERF_COUNTERS.rasterSurfaceEncodeCount);
    const promise = capabilities
      .encodeCanvas(canvas)
      .then((src) => snapshot.finish(src, start));
    if (key) record.pendingSnapshot = { key, promise };
    try {
      return await promise;
    } finally {
      if (record.pendingSnapshot?.promise === promise)
        record.pendingSnapshot = null;
    }
  },
});

export const copyCommittedCanvas = (
  capabilities: Canvas2dRasterCapabilities,
  record: SurfaceRecord,
  source: RasterBox = {
    x: 0,
    y: 0,
    width: record.presentation.canvas.width,
    height: record.presentation.canvas.height,
  }
) => {
  const canvas = capabilities.createCanvas(source.width, source.height);
  const context = requireCanvas2dContext(canvas);
  context.save();
  context.translate(-source.x, -source.y);
  context.drawImage(record.presentation.canvas, 0, 0);
  applyRasterPatches(context, record.surface.getUncommittedPatches());
  context.restore();
  return canvas;
};

const encodeClipboardPngSync = (
  capabilities: Canvas2dRasterCapabilities,
  snapshot: ReturnType<typeof prepareSnapshot>
) => {
  const canvas = snapshot.getCanvas(capabilities);
  const start = getPerfNow();
  incrementPerfCounter(PERF_COUNTERS.rasterSurfaceEncodeCount);
  return snapshot.finish(canvas.toDataURL("image/png"), start);
};

const prepareSnapshot = (
  record: SurfaceRecord,
  sourceBounds?: RasterBox,
  pixels?: RasterBox,
  requested?: RasterBox
) => {
  const { presentation, pixelVersion } = record;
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
    : (requested ?? display);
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
  const hasPreview = record.surface.getUncommittedPatches().length > 0;
  const full =
    sourceX === 0 &&
    sourceY === 0 &&
    width === presentation.canvas.width &&
    height === presentation.canvas.height;
  const key = hasPreview
    ? null
    : `${pixelVersion}:${sourceX}:${sourceY}:${width}:${height}:${region.x}:${region.y}:${region.width}:${region.height}:${Boolean(pixels)}`;

  return {
    cached:
      record.cachedSnapshot?.key === key ? record.cachedSnapshot.result : null,
    key,
    region,
    getCanvas: (capabilities: Canvas2dRasterCapabilities) =>
      full && !hasPreview
        ? presentation.canvas
        : copyCommittedCanvas(capabilities, record, {
            x: sourceX,
            y: sourceY,
            width,
            height,
          }),
    finish: (src: string, startMs: number) => {
      const endMs = getPerfNow();
      recordPerfSpan({
        depth: 0,
        durationMs: endMs - startMs,
        endMs,
        label: PERF_SPANS.rasterSurfaceEncode,
        startMs,
      });
      const result = {
        ...(pixels ? { bounds: region } : {}),
        height: region.height,
        pixelHeight: height,
        pixelWidth: width,
        src,
        width: region.width,
      };
      if (key && record.pixelVersion === pixelVersion)
        record.cachedSnapshot = { key, result };
      return result;
    },
  };
};
