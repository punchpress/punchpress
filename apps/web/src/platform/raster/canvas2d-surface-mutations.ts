import { PERF_SPANS, recordPerfSpan } from "@punchpress/engine";
import { getPixelRegion, getSurfaceToPixels } from "./canvas2d-pixel-rect";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";
import { getCanvas2dRasterDisplay } from "./canvas2d-raster-display";
import { unionRects } from "./canvas2d-raster-patches";
import type {
  Canvas2dRasterRuntime,
  CreateSurfaceRecordInput,
  SurfaceRecord,
} from "./canvas2d-raster-runtime-types";
import type { Canvas2dRasterSurface } from "./canvas2d-raster-surface";
import {
  drawHighQualityResample,
  getSurfaceKey,
} from "./canvas2d-surface-lifecycle";
import { copyCommittedCanvas, getPerfNow } from "./canvas2d-surface-snapshot";

interface SurfaceMutationDeps {
  capabilities: Canvas2dRasterCapabilities;
  createRecord: (input: CreateSurfaceRecordInput) => SurfaceRecord;
  createSurface: (
    targetId: string,
    canvas: HTMLCanvasElement
  ) => Canvas2dRasterSurface;
  createSwapPatch: (
    targetId: string,
    beforeRecord: SurfaceRecord,
    afterRecord: SurfaceRecord
  ) => { redo: () => void; undo: () => void };
  notify: () => void;
  records: Map<string, SurfaceRecord>;
  resampleVersions: Map<string, number>;
}

export const createCanvas2dSurfaceMutations = ({
  capabilities,
  createRecord,
  createSurface,
  createSwapPatch,
  notify,
  records,
  resampleVersions,
}: SurfaceMutationDeps): Pick<
  Canvas2dRasterRuntime,
  | "adoptSnapshot"
  | "cancelResample"
  | "copySurface"
  | "extendSurface"
  | "readSurfacePixels"
  | "resampleSurface"
  | "shiftSurfaceBounds"
  | "writeSurfacePixels"
> => ({
  adoptSnapshot: (targetId, { bounds, src }) => {
    const record = records.get(targetId);

    if (!record) {
      return;
    }

    Object.assign(record.presentation, {
      height: bounds.height,
      sourceBounds: { ...bounds },
      width: bounds.width,
      x: bounds.x,
      y: bounds.y,
    });
    record.source = src;
    record.cachedSnapshot = null;
    record.pendingSnapshot = null;
    record.pixelVersion += 1;
    record.key = getSurfaceKey({
      bounds,
      height: record.presentation.canvas.height,
      id: targetId,
      src,
      width: record.presentation.canvas.width,
    });
    notify();
  },
  cancelResample: (targetId) => {
    resampleVersions.set(targetId, (resampleVersions.get(targetId) ?? 0) + 1);
  },
  copySurface: (sourceId, targetId) => {
    const record = records.get(sourceId);
    if (!record || (record.decodedFromSource && record.pixelVersion === 0))
      return false;
    const copy = createRecord({
      bounds: record.presentation,
      canvas: copyCommittedCanvas(capabilities, record),
      source: record.source,
      sourceBounds: record.presentation.sourceBounds,
      targetId,
    });
    if (record.contentPixels) copy.contentPixels = { ...record.contentPixels };
    records.set(targetId, copy);
    notify();
    return true;
  },
  extendSurface: ({ bounds, pixelSize, sourceBounds, targetId }) => {
    const beforeRecord = records.get(targetId);

    if (!beforeRecord) {
      return null;
    }

    const canvas = capabilities.createCanvas(pixelSize.width, pixelSize.height);
    const display = getCanvas2dRasterDisplay(
      beforeRecord.presentation,
      sourceBounds
    );
    const scaleX = pixelSize.width / bounds.width;
    const scaleY = pixelSize.height / bounds.height;

    requireCanvas2dContext(canvas).drawImage(
      beforeRecord.presentation.canvas,
      (display.x - bounds.x) * scaleX,
      (display.y - bounds.y) * scaleY,
      display.width * scaleX,
      display.height * scaleY
    );

    const afterRecord = createRecord({
      bounds,
      canvas,
      source: beforeRecord.source,
      sourceBounds,
      targetId,
    });
    afterRecord.contentPixels =
      getPixelRegion(getSurfaceToPixels(canvas, bounds), display, canvas) ??
      undefined;
    const patch = createSwapPatch(targetId, beforeRecord, afterRecord);

    patch.redo();
    return patch;
  },
  readSurfacePixels: (targetId) => {
    const canvas = records.get(targetId)?.presentation.canvas;

    if (!canvas) {
      return null;
    }

    const { data, height, width } = requireCanvas2dContext(canvas).getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );

    return { data, height, width };
  },
  resampleSurface: async ({ bounds, pixelSize, sourceBounds, targetId }) => {
    const beforeRecord = records.get(targetId);

    if (!beforeRecord) {
      throw new Error(`Raster surface is not resident: ${targetId}`);
    }

    const version = (resampleVersions.get(targetId) ?? 0) + 1;
    resampleVersions.set(targetId, version);
    await capabilities.scheduleResample?.();

    if (
      resampleVersions.get(targetId) !== version ||
      records.get(targetId) !== beforeRecord
    ) {
      throw new Error(`Raster resample was superseded: ${targetId}`);
    }

    const resampleStartedAt = getPerfNow();
    const canvas = capabilities.createCanvas(pixelSize.width, pixelSize.height);
    drawHighQualityResample(
      capabilities,
      beforeRecord.presentation.canvas,
      canvas
    );
    const resampleEndedAt = getPerfNow();

    recordPerfSpan({
      depth: 0,
      durationMs: resampleEndedAt - resampleStartedAt,
      endMs: resampleEndedAt,
      label: PERF_SPANS.rasterSurfaceResample,
      startMs: resampleStartedAt,
    });

    if (
      resampleVersions.get(targetId) !== version ||
      records.get(targetId) !== beforeRecord
    ) {
      throw new Error(`Raster resample was superseded: ${targetId}`);
    }

    return createSwapPatch(
      targetId,
      beforeRecord,
      createRecord({
        bounds,
        canvas,
        source: beforeRecord.source,
        sourceBounds,
        targetId,
      })
    );
  },
  shiftSurfaceBounds: (targetId, x, y) => {
    const presentation = records.get(targetId)?.presentation;

    if (!(presentation && (x || y))) {
      return;
    }

    presentation.x += x;
    presentation.y += y;
    notify();
  },
  writeSurfacePixels: (targetId, data, destination) => {
    const beforeRecord = records.get(targetId);

    if (!beforeRecord) {
      return null;
    }

    const { height, width } = beforeRecord.presentation.canvas;
    const canvas = capabilities.createCanvas(width, height);

    requireCanvas2dContext(canvas).putImageData(
      new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height),
      0,
      0
    );

    const region =
      destination &&
      getPixelRegion(destination.matrix, destination.rect, canvas);
    const { contentPixels } = beforeRecord;
    const patch = createSwapPatch(targetId, beforeRecord, {
      ...beforeRecord,
      contentPixels:
        contentPixels && region
          ? unionRects(contentPixels, region)
          : contentPixels,
      cachedSnapshot: null,
      pendingSnapshot: null,
      pixelVersion: beforeRecord.pixelVersion + 1,
      presentation: { ...beforeRecord.presentation, canvas },
      surface: createSurface(targetId, canvas),
    });

    patch.redo();
    return patch;
  },
});
