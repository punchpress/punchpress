import {
  incrementPerfCounter,
  measurePerf,
  PERF_COUNTERS,
  PERF_SPANS,
  type RasterDirtyRegion,
  type RasterPresentationListener,
  type RasterStrokeContext,
  type RasterSurface,
  type RasterSurfaceSession,
} from "@punchpress/engine";
import {
  type Canvas2dBrushTipCache,
  createCanvas2dBrushTipCache,
} from "./brush-tip-cache";
import {
  clipContextToWritablePolygon,
  getDabsDirtyRegion,
  paintDabs,
} from "./canvas2d-dab-painter";
import {
  type Canvas2dRasterCapabilities,
  requireCanvas2dContext,
} from "./canvas2d-raster-capabilities";
import {
  applyRasterPatches,
  type Canvas2dRasterPatch,
  captureRasterPatch,
  createCombinedBeforePatch,
  createStrokePatch,
  growRollbackBounds,
  subtractContainedRect,
  unionRects,
} from "./canvas2d-raster-patches";
import { createCanvas2dSelectionClip } from "./canvas2d-selection-clip";

export {
  applyRasterPatches,
  type Canvas2dRasterPatch,
  captureRasterPatch,
} from "./canvas2d-raster-patches";

export interface Canvas2dRasterSurface extends RasterSurface {
  getUncommittedPatches: () => readonly Canvas2dRasterPatch[];
}

export const createCanvas2dRasterSurface = (
  canvas: HTMLCanvasElement,
  capabilities: Canvas2dRasterCapabilities,
  notifyPresentationChanged: RasterPresentationListener = () => undefined,
  brushTipCache: Canvas2dBrushTipCache = createCanvas2dBrushTipCache(
    capabilities
  ),
  onPixelsMutated: (region: RasterDirtyRegion) => void = () => undefined
): Canvas2dRasterSurface => {
  let uncommittedPatches: readonly Canvas2dRasterPatch[] = [];

  return {
    beginStroke: (context) => {
      const session = createCanvas2dRasterSurfaceSession(
        canvas,
        context,
        capabilities,
        notifyPresentationChanged,
        brushTipCache,
        (patches) => {
          uncommittedPatches = patches;
        },
        onPixelsMutated
      );

      return session;
    },
    getUncommittedPatches: () => uncommittedPatches,
  };
};

const createCanvas2dRasterSurfaceSession = (
  canvas: HTMLCanvasElement,
  strokeContext: Readonly<RasterStrokeContext>,
  capabilities: Canvas2dRasterCapabilities,
  notifyPresentationChanged: RasterPresentationListener,
  brushTipCache: Canvas2dBrushTipCache,
  setUncommittedPatches: (patches: readonly Canvas2dRasterPatch[]) => void,
  onPixelsMutated: (region: RasterDirtyRegion) => void
): RasterSurfaceSession => {
  const context = requireCanvas2dContext(canvas);
  let dirtyRegion: RasterDirtyRegion | null = null;
  let rollbackBounds: RasterDirtyRegion | null = null;
  const rollbackPatches: Canvas2dRasterPatch[] = [];
  let isFirstDab = true;
  let state: "active" | "cancelled" | "committed" = "active";
  let selectionClip = createCanvas2dSelectionClip({
    canvas,
    capabilities,
    strokeContext,
  });

  const requireActive = () => {
    if (state !== "active") {
      throw new Error(`Canvas2D Raster session is already ${state}`);
    }
  };

  const finish = (nextState: "cancelled" | "committed") => {
    state = nextState;
    setUncommittedPatches([]);
    selectionClip?.release();
    selectionClip = null;
    const beforePatch = createCombinedBeforePatch({
      capabilities,
      dirtyRegion,
      patches: rollbackPatches,
    });

    rollbackPatches.length = 0;
    return beforePatch;
  };

  return {
    applyDabs: (dabs) => {
      requireActive();
      if (dabs.length === 0) {
        return;
      }

      const dabsRegion = getDabsDirtyRegion(dabs, strokeContext.target);
      const nextDirtyRegion =
        dabsRegion && selectionClip
          ? selectionClip.clipRegion(dabsRegion)
          : dabsRegion;

      if (!nextDirtyRegion) {
        return;
      }

      const apply = () => {
        const nextBounds = growRollbackBounds(
          rollbackBounds,
          nextDirtyRegion,
          canvas
        );
        for (const region of subtractContainedRect(
          nextBounds,
          rollbackBounds
        )) {
          rollbackPatches.push(
            captureRasterPatch({ capabilities, region, source: canvas })
          );
        }
        setUncommittedPatches(rollbackPatches);
        rollbackBounds = nextBounds;
        dirtyRegion = unionRects(dirtyRegion, nextDirtyRegion);
        const paint = (target: CanvasRenderingContext2D) => {
          target.save();
          clipContextToWritablePolygon(target, strokeContext.target);
          paintDabs(target, dabs, strokeContext, brushTipCache);
          target.restore();
        };

        if (selectionClip) {
          selectionClip.paint(nextDirtyRegion, paint);
        } else {
          paint(context);
        }
        notifyPresentationChanged(nextDirtyRegion);
        incrementPerfCounter(PERF_COUNTERS.rasterStrokeDabs, dabs.length);
        incrementPerfCounter(PERF_COUNTERS.rasterStrokeDirectPresentation);
      };

      measurePerf(PERF_SPANS.rasterStrokeApplyDabs, () => {
        if (isFirstDab) {
          isFirstDab = false;
          measurePerf(PERF_SPANS.rasterStrokeFirstDab, apply);
          return;
        }

        apply();
      });
    },
    cancel: () => {
      requireActive();

      measurePerf(PERF_SPANS.rasterStrokeCancel, () => {
        const beforePatch = finish("cancelled");

        if (beforePatch) {
          applyRasterPatches(context, [beforePatch]);
        }
        notifyPresentationChanged();
      });
    },
    commit: () => {
      requireActive();
      return measurePerf(PERF_SPANS.rasterStrokeCommit, () => {
        if (dirtyRegion) {
          incrementPerfCounter(
            PERF_COUNTERS.rasterStrokeDirtyAreaPixels,
            dirtyRegion.width * dirtyRegion.height
          );
          onPixelsMutated(dirtyRegion);
        }

        const afterPatch = dirtyRegion
          ? captureRasterPatch({
              capabilities,
              region: dirtyRegion,
              source: canvas,
            })
          : null;
        const beforePatch = finish("committed");

        return {
          dirtyRegion,
          ...(afterPatch && beforePatch
            ? {
                patch: createStrokePatch(
                  context,
                  { after: afterPatch, before: beforePatch },
                  notifyPresentationChanged,
                  onPixelsMutated
                ),
              }
            : {}),
          targetId: strokeContext.target.id,
        };
      });
    },
  };
};
