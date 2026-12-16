import { measurePerf, PERF_SPANS } from "@punchpress/engine";
import { createCanvas2dBrushTipCache } from "./brush-tip-cache";
import { pixelPreview } from "./canvas2d-pixel-preview";
import { createCanvas2dPlanePixels } from "./canvas2d-plane-pixels";
import { createCanvas2dPngCodec } from "./canvas2d-png-codec";
import {
  browserCanvas2dCapabilities,
  type Canvas2dRasterCapabilities,
} from "./canvas2d-raster-capabilities";
import {
  type Canvas2dRasterPresentation,
  getCanvas2dRasterDisplay,
} from "./canvas2d-raster-display";
import { unionRects } from "./canvas2d-raster-patches";
import type {
  Canvas2dRasterRuntime,
  CreateSurfaceRecordInput,
  SurfaceRecord,
  RasterBox,
  PendingSurface,
} from "./canvas2d-raster-runtime-types";
import { createCanvas2dRasterSurface } from "./canvas2d-raster-surface";
import { getSurfaceKey, prepareSurface } from "./canvas2d-surface-lifecycle";
import { createCanvas2dSurfaceMutations } from "./canvas2d-surface-mutations";
import { snapshotSurfaceRecordAsync } from "./canvas2d-surface-snapshot";
import { renderLayers, copyMerged } from "./render-layers";

export type { Canvas2dRasterRuntime } from "./canvas2d-raster-runtime-types";

export const createCanvas2dRasterRuntime = (
  capabilities: Canvas2dRasterCapabilities = browserCanvas2dCapabilities
): Canvas2dRasterRuntime => {
  const brushTipCache = createCanvas2dBrushTipCache(capabilities);
  const previews = new Map<string, Canvas2dRasterPresentation>();
  const records = new Map<string, SurfaceRecord>();
  const pending = new Map<string, PendingSurface>();
  const listeners = new Set<() => void>();
  const presentationListeners = new Map<string, Set<() => void>>();
  const resampleVersions = new Map<string, number>();

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };
  const notifyPresentation = (targetId: string) => {
    for (const listener of presentationListeners.get(targetId) ?? []) {
      listener();
    }
  };
  const markPixelsMutated = (targetId: string, region: RasterBox) => {
    const record = records.get(targetId);

    if (!record) {
      return;
    }

    if (record.contentPixels)
      record.contentPixels = unionRects(record.contentPixels, region);
    record.pixelVersion += 1;
    record.cachedSnapshot = null;
    record.pendingSnapshot = null;
  };
  const createSurface = (targetId: string, canvas: HTMLCanvasElement) =>
    createCanvas2dRasterSurface(
      canvas,
      capabilities,
      () => notifyPresentation(targetId),
      brushTipCache,
      (region) => markPixelsMutated(targetId, region)
    );
  const publishRecord = (targetId: string, record: SurfaceRecord) => {
    records.set(targetId, record);
    notify();
    notifyPresentation(targetId);
  };
  const createSwapPatch = (
    targetId: string,
    beforeRecord: SurfaceRecord,
    afterRecord: SurfaceRecord
  ) => ({
    redo: () => publishRecord(targetId, afterRecord),
    undo: () => publishRecord(targetId, beforeRecord),
  });
  const createRecord = ({
    bounds,
    canvas,
    source,
    sourceBounds,
    targetId,
  }: CreateSurfaceRecordInput): SurfaceRecord => ({
    cachedSnapshot: null,
    key: `${canvas.width}:${canvas.height}:${bounds.x}:${bounds.y}:${source}`,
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
    source,
    surface: createSurface(targetId, canvas),
  });

  return {
    renderLayers,
    copyMerged,
    ...createCanvas2dPlanePixels({
      capabilities,
      getRecord: (targetId) => records.get(targetId),
      notifyPresentation,
      onPixelsMutated: markPixelsMutated,
    }),
    ...createCanvas2dPngCodec(capabilities),
    ...createCanvas2dSurfaceMutations({
      capabilities,
      createRecord,
      createSurface,
      createSwapPatch,
      notify,
      records,
      resampleVersions,
    }),
    createBlankSurface: (input) => {
      const canvas = measurePerf(PERF_SPANS.rasterSurfaceAllocate, () =>
        capabilities.createCanvas(input.width, input.height)
      );
      const record = createRecord({
        bounds: input.bounds,
        canvas,
        source: input.src ?? "",
        sourceBounds: input.sourceBounds,
        targetId: input.id,
      });

      pending.delete(input.id);
      records.set(input.id, record);
      notify();
      return record.surface;
    },
    ensureSurface: async (input) => {
      const current = records.get(input.id);
      const pendingSurface = pending.get(input.id);

      if (pendingSurface?.authoritative && !input.authoritative) {
        return await pendingSurface.promise;
      }

      if (current && current.key === getSurfaceKey(input)) {
        return current.presentation;
      }

      if (current) {
        records.delete(input.id);
        notify();
      }

      const key = getSurfaceKey(input);
      if (pendingSurface?.key === key) {
        return await pendingSurface.promise;
      }

      const preparation = prepareSurface(
        input,
        capabilities,
        brushTipCache,
        () => notifyPresentation(input.id),
        (region) => markPixelsMutated(input.id, region)
      ).then((record) => {
        if (pending.get(input.id)?.key === key) {
          records.set(input.id, record);
          notify();
        }

        return record.presentation;
      });

      pending.set(input.id, {
        authoritative: Boolean(input.authoritative),
        key,
        promise: preparation,
      });

      try {
        return await preparation;
      } finally {
        if (pending.get(input.id)?.key === key) {
          pending.delete(input.id);
        }
      }
    },
    hasOriginalPixels: (id, src) => {
      const record = records.get(id);
      return Boolean(
        record?.decodedFromSource &&
        record.pixelVersion === 0 &&
        record.source === src
      );
    },
    getPresentation: (targetId) =>
      previews.get(targetId) ?? records.get(targetId)?.presentation ?? null,
    previewSurfacePixels: pixelPreview({
      records,
      previews,
      capabilities,
      notify,
      notifyPresentation,
    }),
    getSurfaceGeometry: (targetId, sourceBounds) => {
      const presentation = records.get(targetId)?.presentation;

      return presentation
        ? {
            bounds: getCanvas2dRasterDisplay(presentation, sourceBounds),
            pixelSize: {
              height: presentation.canvas.height,
              width: presentation.canvas.width,
            },
          }
        : null;
    },
    retainTargets: (targetIds) => {
      const retainedIds = new Set(targetIds);

      for (const targetId of pending.keys()) {
        if (!retainedIds.has(targetId)) {
          pending.delete(targetId);
        }
      }
    },
    releaseSurface: (targetId) => {
      pending.delete(targetId);

      if (records.delete(targetId)) {
        notify();
      }
    },
    resetSurfaces: () => {
      previews.clear();
      records.clear();
      pending.clear();
      resampleVersions.clear();
      notify();
    },
    resolveSurface: (target) => {
      const record = records.get(target.id);

      if (!(
        record &&
        record.presentation.canvas.width === target.pixelSize.width &&
        record.presentation.canvas.height === target.pixelSize.height
      )) {
        return null;
      }

      return record.surface;
    },
    snapshotSurfaceAsync: async (targetId, region, sourceBounds, purpose) => {
      const record = records.get(targetId);

      if (!record) {
        return null;
      }

      return await snapshotSurfaceRecordAsync({
        pixels: purpose === "document" ? record.contentPixels : undefined,
        capabilities,
        record,
        region,
        sourceBounds,
      });
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    subscribePresentation: (targetId, listener) => {
      const targetListeners =
        presentationListeners.get(targetId) ?? new Set<() => void>();

      targetListeners.add(listener);
      presentationListeners.set(targetId, targetListeners);

      return () => {
        targetListeners.delete(listener);

        if (targetListeners.size === 0) {
          presentationListeners.delete(targetId);
        }
      };
    },
  };
};
