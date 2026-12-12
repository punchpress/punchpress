import type {
  RasterCommit,
  RasterOperation,
  RasterPoint,
  RasterStrokeContext,
  RasterStrokeSelection,
  RasterStrokeSettings,
  RasterSurface,
  RasterTarget,
} from "./contracts";
import { createRasterDabGenerator } from "./dab-generator";
import { getRasterStrokeReach } from "./settings";
import {
  clipRasterSegmentToTarget,
  containsTargetPoint,
} from "./stroke-clipping";

export { clipRasterSegmentToTarget } from "./stroke-clipping";

type CreateRasterStrokeInput = {
  operation: RasterOperation;
  point: RasterPoint;
  selection?: RasterStrokeSelection;
  settings: RasterStrokeSettings;
  surface: RasterSurface;
  target: RasterTarget;
};

export type RasterStroke = {
  append: (points: readonly RasterPoint[]) => void;
  cancel: () => void;
  catchUp: () => void;
  commit: () => RasterCommit;
};

export const createRasterStroke = ({
  operation,
  point,
  selection,
  settings,
  surface,
  target,
}: CreateRasterStrokeInput): RasterStroke => {
  const context = freezeContext({ operation, selection, settings, target });
  const generator = createBoundedDabGenerator(context);
  const surfaceSession = surface.beginStroke(context);
  let state: "active" | "cancelled" | "committed" = "active";

  surfaceSession.applyDabs(generator.append([point]));

  const requireActive = () => {
    if (state !== "active") {
      throw new Error(`Raster stroke is already ${state}`);
    }
  };

  return {
    append: (points) => {
      requireActive();
      surfaceSession.applyDabs(generator.append(points));
    },
    cancel: () => {
      requireActive();
      state = "cancelled";
      surfaceSession.cancel();
    },
    catchUp: () => {
      if (state === "active") {
        surfaceSession.applyDabs(generator.catchUp());
      }
    },
    commit: () => {
      requireActive();
      surfaceSession.applyDabs(generator.finish());
      state = "committed";
      return surfaceSession.commit();
    },
  };
};

const freezeContext = ({
  operation,
  selection,
  settings,
  target,
}: RasterStrokeContext): RasterStrokeContext =>
  Object.freeze({
    operation,
    ...(selection ? { selection: Object.freeze({ ...selection }) } : {}),
    settings: Object.freeze({
      ...settings,
      tip: Object.freeze({ ...settings.tip }),
    }),
    target: Object.freeze({
      ...target,
      bounds: Object.freeze({ ...target.bounds }),
      pixelSize: Object.freeze({ ...target.pixelSize }),
      writableBounds: target.writableBounds
        ? Object.freeze({ ...target.writableBounds })
        : undefined,
      writablePolygon: target.writablePolygon
        ? Object.freeze(
            target.writablePolygon.map((point) => Object.freeze({ ...point }))
          )
        : undefined,
    }),
  });

const createBoundedDabGenerator = (context: Readonly<RasterStrokeContext>) => {
  const writableBounds = context.target.writableBounds || context.target.bounds;
  const radius = getRasterStrokeReach(context.settings);
  const clipBounds = {
    maxX: writableBounds.x + writableBounds.width + radius,
    maxY: writableBounds.y + writableBounds.height + radius,
    minX: writableBounds.x - radius,
    minY: writableBounds.y - radius,
  };
  let generator: ReturnType<typeof createRasterDabGenerator> | null = null;
  let previousPoint: RasterPoint | null = null;
  let segmentWasInside = false;

  return {
    append: (points: readonly RasterPoint[]) => {
      const dabs = [];

      for (const point of points) {
        assertFinitePoint(point);
      }

      for (const point of points) {
        if (!previousPoint) {
          previousPoint = { ...point };

          if (containsTargetPoint(context, clipBounds, point, radius)) {
            generator = createRasterDabGenerator(context.settings);
            dabs.push(...generator.append([point]));
            segmentWasInside = true;
          }
          continue;
        }

        const clipped = clipRasterSegmentToTarget({
          end: point,
          radius,
          start: previousPoint,
          target: context.target,
        });

        if (!clipped) {
          generator = null;
          segmentWasInside = false;
          previousPoint = { ...point };
          continue;
        }

        if (!(generator && segmentWasInside)) {
          generator = createRasterDabGenerator(context.settings);
          const runStartIndex = dabs.length;

          dabs.push(...generator.append([clipped.start]));
          if (dabs[runStartIndex]) {
            dabs[runStartIndex].startsRun = true;
          }
        }

        if (
          clipped.end.x !== clipped.start.x ||
          clipped.end.y !== clipped.start.y
        ) {
          dabs.push(...generator.append([clipped.end]));
        }

        segmentWasInside = containsTargetPoint(
          context,
          clipBounds,
          point,
          radius
        );
        if (!segmentWasInside) {
          dabs.push(...generator.finish());
          generator = null;
        }
        previousPoint = { ...point };
      }

      return dabs;
    },
    catchUp: () => generator?.catchUp() || [],
    finish: () => generator?.finish() || [],
  };
};

const assertFinitePoint = (point: RasterPoint) => {
  if (!(Number.isFinite(point.x) && Number.isFinite(point.y))) {
    throw new Error("Raster points must use finite coordinates");
  }
};
