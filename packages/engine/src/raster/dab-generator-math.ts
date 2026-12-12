import type { RasterDab, RasterPoint, RasterStrokeSettings } from "./contracts";

const RESAMPLE_EPSILON = 1e-9;

export const advanceDabRandom = (random: () => number) => {
  random();
  random();
  random();
  random();
};

export const translatePoint = (
  point: RasterPoint | null,
  deltaX: number,
  deltaY: number
): RasterPoint | null =>
  point ? { x: point.x + deltaX, y: point.y + deltaY } : null;

export type SegmentResampleInput = {
  distanceToNext: number;
  end: RasterPoint;
  interval: number;
  start: RasterPoint;
};

export const resampleSegment = ({
  distanceToNext,
  end,
  interval,
  start,
}: SegmentResampleInput) => {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const length = Math.hypot(deltaX, deltaY);

  if (!Number.isFinite(length)) {
    throw new Error("Raster segment length must be finite");
  }

  if (length === 0) {
    return { distanceToNext, points: [] };
  }

  const points: RasterPoint[] = [];
  let traveled = distanceToNext;

  while (traveled <= length + RESAMPLE_EPSILON) {
    points.push(interpolatePoint(start, end, Math.min(1, traveled / length)));
    traveled += interval;
  }

  return {
    distanceToNext: traveled - length,
    points,
  };
};

export const createDab = (
  center: RasterPoint,
  settings: RasterStrokeSettings,
  random: () => number
): RasterDab => {
  const scatterAngle = random() * Math.PI * 2;
  const scatterDistance = random() * settings.scatter * settings.size * 0.5;
  const size = settings.size * (1 - settings.sizeJitter * random());
  const angle =
    settings.angle + (random() * 2 - 1) * settings.angleJitter * 180;

  return {
    angle: roundCoordinate(angle),
    center: {
      x: roundCoordinate(center.x + Math.cos(scatterAngle) * scatterDistance),
      y: roundCoordinate(center.y + Math.sin(scatterAngle) * scatterDistance),
    },
    color: settings.color,
    flow: settings.flow,
    hardness: settings.hardness,
    opacity: settings.opacity,
    roundness: settings.roundness,
    size: roundCoordinate(size),
    tip: { ...settings.tip },
  };
};

export const interpolatePoint = (
  start: RasterPoint,
  end: RasterPoint,
  progress: number
): RasterPoint => ({
  x: roundCoordinate(start.x + (end.x - start.x) * progress),
  y: roundCoordinate(start.y + (end.y - start.y) * progress),
});

const roundCoordinate = (value: number) => {
  const scaled = value * 1_000_000_000_000;

  return Number.isFinite(scaled)
    ? Math.round(scaled) / 1_000_000_000_000
    : value;
};

export const clonePoint = (point: RasterPoint): RasterPoint => ({
  x: roundCoordinate(point.x),
  y: roundCoordinate(point.y),
});

export const pointsEqual = (
  first: RasterPoint,
  second: RasterPoint | null
): boolean => first.x === second?.x && first.y === second.y;

export const assertValidRasterPoints = (
  points: readonly RasterPoint[],
  previousPoint: RasterPoint | null
) => {
  let previous = previousPoint;

  for (const point of points) {
    if (!(Number.isFinite(point.x) && Number.isFinite(point.y))) {
      throw new Error("Raster points must use finite coordinates");
    }

    if (
      previous &&
      !Number.isFinite(Math.hypot(point.x - previous.x, point.y - previous.y))
    ) {
      throw new Error("Raster segment length must be finite");
    }

    previous = point;
  }
};

export const cloneSettings = (
  settings: RasterStrokeSettings
): RasterStrokeSettings => ({
  angle: settings.angle ?? 0,
  angleJitter: settings.angleJitter ?? 0,
  color: settings.color,
  flow: settings.flow ?? 1,
  hardness: settings.hardness,
  opacity: settings.opacity,
  roundness: settings.roundness ?? 1,
  scatter: settings.scatter ?? 0,
  seed: settings.seed ?? 1,
  size: settings.size,
  sizeJitter: settings.sizeJitter ?? 0,
  smoothing: settings.smoothing,
  spacing: settings.spacing,
  tip: { ...settings.tip },
});

export const createSeededRandom = (seed: number) => {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b_79f5) >>> 0;
    let value = state;

    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);

    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
};
