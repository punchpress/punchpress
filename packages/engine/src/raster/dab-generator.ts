import type { RasterDab, RasterPoint, RasterStrokeSettings } from "./contracts";
import {
  advanceDabRandom,
  assertValidRasterPoints,
  clonePoint,
  cloneSettings,
  createDab,
  createSeededRandom,
  interpolatePoint,
  pointsEqual,
  resampleSegment,
  translatePoint,
} from "./dab-generator-math";
import { getRasterDabSpacing } from "./dab-spacing";
import { assertValidRasterDynamics } from "./settings";

const SMOOTHING_SIZE_CAP = 200;

export type RasterDabGenerator = {
  append: (
    points: readonly RasterPoint[],
    shouldEmit?: (center: Readonly<RasterPoint>) => boolean
  ) => RasterDab[];
  catchUp: (
    shouldEmit?: (center: Readonly<RasterPoint>) => boolean
  ) => RasterDab[];
  finish: (
    shouldEmit?: (center: Readonly<RasterPoint>) => boolean
  ) => RasterDab[];
  translate: (delta: RasterPoint) => void;
};

export const createRasterDabGenerator = (
  settings: RasterStrokeSettings
): RasterDabGenerator => {
  const fixedSettings = cloneSettings(settings);
  const random = createSeededRandom(fixedSettings.seed);

  assertValidRasterDynamics(fixedSettings);

  const spacing = getRasterDabSpacing(fixedSettings);
  const smoothingDistance =
    Math.min(fixedSettings.size, SMOOTHING_SIZE_CAP) * fixedSettings.smoothing;
  const smoothingSampleDistance =
    smoothingDistance > 0
      ? Math.min(spacing, Math.max(0.25, smoothingDistance / 4))
      : 0;
  let distanceToNextDab = spacing;
  let distanceToNextSmoothingSample = smoothingSampleDistance;
  let finished = false;
  let lastDabPathPoint: RasterPoint | null = null;
  let lastInputPoint: RasterPoint | null = null;
  let smoothedPoint: RasterPoint | null = null;

  const emitDab = (
    center: RasterPoint,
    dabs: RasterDab[],
    shouldEmit?: (center: Readonly<RasterPoint>) => boolean
  ) => {
    if (!shouldEmit || shouldEmit(center)) {
      dabs.push(createDab(center, fixedSettings, random));
      return;
    }

    advanceDabRandom(random);
  };

  const appendDabPathPoint = (
    point: RasterPoint,
    dabs: RasterDab[],
    shouldEmit?: (center: Readonly<RasterPoint>) => boolean
  ) => {
    if (!lastDabPathPoint) {
      lastDabPathPoint = clonePoint(point);
      emitDab(point, dabs, shouldEmit);
      return;
    }

    const resampled = resampleSegment({
      distanceToNext: distanceToNextDab,
      end: point,
      interval: spacing,
      start: lastDabPathPoint,
    });

    for (const center of resampled.points) {
      emitDab(center, dabs, shouldEmit);
    }
    distanceToNextDab = resampled.distanceToNext;
    lastDabPathPoint = clonePoint(point);
  };

  const appendSmoothingGuide = (
    guide: RasterPoint,
    dabs: RasterDab[],
    shouldEmit?: (center: Readonly<RasterPoint>) => boolean
  ) => {
    if (!smoothedPoint) {
      smoothedPoint = clonePoint(guide);
    } else {
      const alpha = 1 - Math.exp(-smoothingSampleDistance / smoothingDistance);

      smoothedPoint = interpolatePoint(smoothedPoint, guide, alpha);
    }

    appendDabPathPoint(smoothedPoint, dabs, shouldEmit);
  };

  const appendInputPoint = (
    point: RasterPoint,
    dabs: RasterDab[],
    shouldEmit?: (center: Readonly<RasterPoint>) => boolean
  ) => {
    if (!lastInputPoint) {
      lastInputPoint = clonePoint(point);
      appendDabPathPoint(point, dabs, shouldEmit);

      if (smoothingDistance > 0) {
        smoothedPoint = clonePoint(point);
      }
      return;
    }

    if (smoothingDistance === 0) {
      appendDabPathPoint(point, dabs, shouldEmit);
      lastInputPoint = clonePoint(point);
      return;
    }

    const guides = resampleSegment({
      distanceToNext: distanceToNextSmoothingSample,
      end: point,
      interval: smoothingSampleDistance,
      start: lastInputPoint,
    });

    for (const guide of guides.points) {
      appendSmoothingGuide(guide, dabs, shouldEmit);
    }

    distanceToNextSmoothingSample = guides.distanceToNext;
    lastInputPoint = clonePoint(point);
  };

  const catchUpToInput = (
    shouldEmit?: (center: Readonly<RasterPoint>) => boolean
  ) => {
    if (
      smoothingDistance === 0 ||
      !lastInputPoint ||
      pointsEqual(lastInputPoint, lastDabPathPoint)
    ) {
      return [];
    }

    const dabs: RasterDab[] = [];

    appendDabPathPoint(lastInputPoint, dabs, shouldEmit);
    smoothedPoint = clonePoint(lastInputPoint);
    return dabs;
  };

  return {
    append: (points, shouldEmit) => {
      if (finished) {
        throw new Error("Cannot append points to a finished Raster stroke");
      }

      assertValidRasterPoints(points, lastInputPoint);

      const dabs: RasterDab[] = [];

      for (const point of points) {
        appendInputPoint(point, dabs, shouldEmit);
      }

      return dabs;
    },
    catchUp: (shouldEmit) => (finished ? [] : catchUpToInput(shouldEmit)),
    finish: (shouldEmit) => {
      if (finished) {
        return [];
      }

      finished = true;
      return catchUpToInput(shouldEmit);
    },
    translate: ({ x, y }) => {
      if (!(Number.isFinite(x) && Number.isFinite(y))) {
        throw new Error("Raster Dab translation must be finite");
      }

      lastDabPathPoint = translatePoint(lastDabPathPoint, x, y);
      lastInputPoint = translatePoint(lastInputPoint, x, y);
      smoothedPoint = translatePoint(smoothedPoint, x, y);
    },
  };
};
