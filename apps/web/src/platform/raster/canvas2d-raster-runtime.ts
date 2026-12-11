import {
  incrementPerfCounter,
  measurePerf,
  PERF_COUNTERS,
  PERF_SPANS,
  type RasterSurfaceResolver,
  recordPerfSpan,
} from "@punchpress/engine";
import { createCanvas2dBrushTipCache } from "./brush-tip-cache";
import { createCanvas2dPlanePixels } from "./canvas2d-plane-pixels";
import { createCanvas2dPngCodec } from "./canvas2d-png-codec";
import {
  browserCanvas2dCapabilities,
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";
import {
  type Canvas2dRasterPresentation,
  getCanvas2dRasterDisplay,
} from "./canvas2d-raster-display";
import {
  type Canvas2dRasterSurface,
  createCanvas2dRasterSurface,
} from "./canvas2d-raster-surface";

interface EnsureCanvas2dRasterSurfaceInput {
  authoritative?: boolean;
  bounds?: { height: number; width: number; x: number; y: number };
  height: number;
  id: string;
  sourceBounds?: { height: number; width: number; x: number; y: number };
  src: string;
  width: number;
}

export interface Canvas2dRasterRuntime extends RasterSurfaceResolver {
  cancelResample: (targetId: string) => void;
  ensureSurface: (
    input: EnsureCanvas2dRasterSurfaceInput
  ) => Promise<Canvas2dRasterPresentation>;
  getPresentation: (targetId: string) => Canvas2dRasterPresentation | null;
  resetSurfaces: () => void;
  shiftSurfaceBounds: (targetId: string, x: number, y: number) => void;
  snapshotSurfaceAsync: (
    targetId: string,
    region: { height: number; width: number; x: number; y: number },
    sourceBounds?: { height: number; width: number; x: number; y: number }
  ) => Promise<{
    height: number;
    pixelHeight: number;
    pixelWidth: number;
    src: string;
    width: number;
  } | null>;
  subscribe: (listener: () => void) => () => void;
  subscribePresentation: (targetId: string, listener: () => void) => () => void;
}

interface CachedSurfaceSnapshot {
  key: string;
  result: {
    height: number;
    pixelHeight: number;
    pixelWidth: number;
    src: string;
    width: number;
  };
}

interface PendingSurfaceSnapshot {
  key: string;
  promise: Promise<CachedSurfaceSnapshot["result"]>;
}

interface SurfaceRecord {
  cachedSnapshot: CachedSurfaceSnapshot | null;
  key: string;
  pendingSnapshot: PendingSurfaceSnapshot | null;
  pixelVersion: number;
  presentation: Canvas2dRasterPresentation;
  source: string;
  surface: Canvas2dRasterSurface;
}

export const createCanvas2dRasterRuntime = (
  capabilities: Canvas2dRasterCapabilities = browserCanvas2dCapabilities
): Canvas2dRasterRuntime => {
  const brushTipCache = createCanvas2dBrushTipCache(capabilities);
  const records = new Map<string, SurfaceRecord>();
  const pending = new Map<
    string,
    {
      authoritative: boolean;
      key: string;
      promise: Promise<Canvas2dRasterPresentation>;
    }
  >();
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
  const markPixelsMutated = (targetId: string) => {
    const record = records.get(targetId);

    if (!record) {
      return;
    }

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
      () => markPixelsMutated(targetId)
    );
  // Undo and redo republish whole surface records, so strokes made before
  // the swap still patch the canvas they were made on.
  const createSwapPatch = (
    targetId: string,
    beforeRecord: SurfaceRecord,
    afterRecord: SurfaceRecord
  ) => ({
    redo: () => publishRecord(targetId, afterRecord),
    undo: () => publishRecord(targetId, beforeRecord),
  });

  const publishRecord = (targetId: string, record: SurfaceRecord) => {
    records.set(targetId, record);
    notify();
    notifyPresentation(targetId);
  };
  const createRecord = ({
    bounds,
    canvas,
    source,
    sourceBounds,
    targetId,
  }): SurfaceRecord => ({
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
    ...createCanvas2dPlanePixels({
      capabilities,
      getRecord: (targetId) => records.get(targetId),
      notifyPresentation,
      onPixelsMutated: markPixelsMutated,
    }),
    ...createCanvas2dPngCodec(capabilities),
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
    createBlankSurface: (input) => {
      const canvas = measurePerf(PERF_SPANS.rasterSurfaceAllocate, () =>
        capabilities.createCanvas(input.width, input.height)
      );
      const record = createRecord({
        bounds: input.bounds,
        canvas,
        source: input.src,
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
        () => {
          notifyPresentation(input.id);
        },
        () => {
          markPixelsMutated(input.id);
        }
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
    extendSurface: ({ bounds, pixelSize, sourceBounds, targetId }) => {
      const beforeRecord = records.get(targetId);

      if (!beforeRecord) {
        return null;
      }

      const canvas = capabilities.createCanvas(
        pixelSize.width,
        pixelSize.height
      );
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
      const patch = createSwapPatch(targetId, beforeRecord, afterRecord);

      patch.redo();
      return patch;
    },
    getPresentation: (targetId) => records.get(targetId)?.presentation || null,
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
      records.clear();
      pending.clear();
      resampleVersions.clear();
      notify();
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

      const resampleStartedAt = getNow();
      const canvas = capabilities.createCanvas(
        pixelSize.width,
        pixelSize.height
      );
      drawHighQualityResample(
        capabilities,
        beforeRecord.presentation.canvas,
        canvas
      );
      const resampleEndedAt = getNow();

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
    readSurfacePixels: (targetId) => {
      const canvas = records.get(targetId)?.presentation.canvas;

      if (!canvas) {
        return null;
      }

      const { data, height, width } = requireCanvas2dContext(
        canvas
      ).getImageData(0, 0, canvas.width, canvas.height);

      return { data, height, width };
    },
    writeSurfacePixels: (targetId, data) => {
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

      const patch = createSwapPatch(targetId, beforeRecord, {
        ...beforeRecord,
        cachedSnapshot: null,
        pendingSnapshot: null,
        pixelVersion: beforeRecord.pixelVersion + 1,
        presentation: { ...beforeRecord.presentation, canvas },
        surface: createSurface(targetId, canvas),
      });

      patch.redo();
      return patch;
    },
    resolveSurface: (target) => {
      const record = records.get(target.id);

      if (
        !(
          record &&
          record.presentation.canvas.width === target.pixelSize.width &&
          record.presentation.canvas.height === target.pixelSize.height
        )
      ) {
        return null;
      }

      return record.surface;
    },
    snapshotSurfaceAsync: async (targetId, region, sourceBounds) => {
      const record = records.get(targetId);
      const presentation = record?.presentation;

      if (!(record && presentation)) {
        return null;
      }

      const display = getCanvas2dRasterDisplay(presentation, sourceBounds);
      const scaleX = presentation.canvas.width / display.width;
      const scaleY = presentation.canvas.height / display.height;
      const width = Math.max(1, Math.ceil(region.width * scaleX));
      const height = Math.max(1, Math.ceil(region.height * scaleY));
      const sourceX = (region.x - display.x) * scaleX;
      const sourceY = (region.y - display.y) * scaleY;
      const isFullSurface =
        sourceX === 0 &&
        sourceY === 0 &&
        width === presentation.canvas.width &&
        height === presentation.canvas.height;
      const uncommittedPatches = record.surface.getUncommittedPatches();
      const pixelVersionAtStart = record.pixelVersion;
      const cacheKey = `${pixelVersionAtStart}:${sourceX}:${sourceY}:${width}:${height}:${region.width}:${region.height}`;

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

        const encodeStartedAt = getNow();
        incrementPerfCounter(PERF_COUNTERS.rasterSurfaceEncodeCount);
        const src = await capabilities.encodeCanvas(canvas);
        const encodeEndedAt = getNow();

        recordPerfSpan({
          depth: 0,
          durationMs: encodeEndedAt - encodeStartedAt,
          endMs: encodeEndedAt,
          label: PERF_SPANS.rasterSurfaceEncode,
          startMs: encodeStartedAt,
        });

        const result = {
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

const drawHighQualityResample = (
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
    region: { height: number; width: number; x: number; y: number };
  }[];
  source: { height: number; width: number; x: number; y: number };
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

const getSurfaceKey = ({
  bounds,
  height,
  src,
  width,
}: EnsureCanvas2dRasterSurfaceInput) =>
  `${width}:${height}:${bounds?.x ?? 0}:${bounds?.y ?? 0}:${src}`;

const prepareSurface = async (
  input: EnsureCanvas2dRasterSurfaceInput,
  capabilities: Canvas2dRasterCapabilities,
  brushTipCache: ReturnType<typeof createCanvas2dBrushTipCache>,
  notifyPresentationChanged: () => void,
  onPixelsMutated: () => void
): Promise<SurfaceRecord> => {
  const canvas = capabilities.createCanvas(input.width, input.height);
  const context = requireCanvas2dContext(canvas);
  const decodeStartedAt = getNow();
  incrementPerfCounter(PERF_COUNTERS.rasterSurfaceDecodeCount);
  const image = await capabilities.decodeImage(input.src);
  const decodeEndedAt = getNow();

  recordPerfSpan({
    depth: 0,
    durationMs: decodeEndedAt - decodeStartedAt,
    endMs: decodeEndedAt,
    label: PERF_SPANS.rasterSurfaceDecode,
    startMs: decodeStartedAt,
  });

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
  const scaleX = input.width / bounds.width;
  const scaleY = input.height / bounds.height;

  context.drawImage(
    image,
    (sourceBounds.x - bounds.x) * scaleX,
    (sourceBounds.y - bounds.y) * scaleY,
    sourceBounds.width * scaleX,
    sourceBounds.height * scaleY
  );

  return {
    cachedSnapshot: null,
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
    source: input.src,
    surface: createCanvas2dRasterSurface(
      canvas,
      capabilities,
      notifyPresentationChanged,
      brushTipCache,
      onPixelsMutated
    ),
  };
};

const getNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();
