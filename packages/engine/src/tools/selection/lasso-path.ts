import type { RasterPoint } from "../../raster/contracts";

/**
 * A lasso outline being built, in plane px. `anchors` index the points a
 * click or fastening point fixed, so Backspace can drop the last segment.
 * `anchors[0]` is always 0. Immutable.
 */
export type LassoPath = {
  readonly anchors: readonly number[];
  readonly points: readonly RasterPoint[];
};

export const startLassoPath = (point: RasterPoint): LassoPath => ({
  anchors: [0],
  points: [point],
});

/** Appends `segment` (points after the current end); anchors its end. */
export const extendLassoPath = (
  path: LassoPath,
  segment: readonly RasterPoint[],
  { anchor = true }: { anchor?: boolean } = {}
): LassoPath => {
  const added = segment.filter(
    (point, index) =>
      !isSamePoint(point, index === 0 ? getLassoEnd(path) : segment[index - 1])
  );
  const points = [...path.points, ...added];

  return {
    anchors:
      anchor && points.length - 1 !== path.anchors.at(-1)
        ? [...path.anchors, points.length - 1]
        : path.anchors,
    points,
  };
};

/** Drops everything after the previous anchor; null when nothing is left. */
export const removeLastLassoAnchor = (path: LassoPath): LassoPath | null => {
  const lastAnchor = path.anchors.at(-1) ?? 0;
  const hasLooseTail = lastAnchor < path.points.length - 1;

  if (hasLooseTail) {
    return { ...path, points: path.points.slice(0, lastAnchor + 1) };
  }

  if (path.anchors.length <= 1) {
    return null;
  }

  const anchors = path.anchors.slice(0, -1);

  return {
    anchors,
    points: path.points.slice(0, (anchors.at(-1) ?? 0) + 1),
  };
};

export const getLassoEnd = (path: LassoPath) =>
  path.points.at(-1) as RasterPoint;

export const getLassoStart = (path: LassoPath) => path.points[0];

/** Snaps `point` to the nearest 45° ray from `origin` (Shift). */
export const constrainTo45 = (origin: RasterPoint, point: RasterPoint) => {
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  const length = dx * Math.cos(angle) + dy * Math.sin(angle);

  return {
    x: Math.round((origin.x + Math.cos(angle) * length) * 100) / 100,
    y: Math.round((origin.y + Math.sin(angle) * length) * 100) / 100,
  };
};

/** An open polyline path for gesture previews. */
export const toOpenSvgPath = (points: readonly RasterPoint[]) =>
  points.length > 0
    ? `M${points.map((point) => `${round(point.x)} ${round(point.y)}`).join("L")}`
    : "";

const isSamePoint = (a: RasterPoint, b: RasterPoint) =>
  a.x === b.x && a.y === b.y;

const round = (value: number) => Math.round(value * 100) / 100;
