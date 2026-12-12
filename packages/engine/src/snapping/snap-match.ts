import type { SnapBounds, SnapLine, SnapTargets } from "./snap-targets";

/** Screen distance within which an edge or center snaps. */
export const SNAP_SCREEN_PX = 6;

const ALIGNED_EPSILON = 0.01;

export interface SnapGuide {
  axis: "x" | "y";
  end: number;
  position: number;
  start: number;
}

interface SnapAxes {
  x: boolean;
  y: boolean;
}

/**
 * Snaps moving bounds so one of their edges or center lands on the nearest
 * target line per axis, and reports a guide for every aligned line.
 */
export const snapBounds = (
  bounds: SnapBounds,
  targets: SnapTargets,
  {
    axes = { x: true, y: true },
    threshold,
  }: { axes?: SnapAxes; threshold: number }
) => {
  const dx = axes.x
    ? getAxisSnapDelta(getBoundsValues(bounds, "x"), targets.x, threshold)
    : 0;
  const dy = axes.y
    ? getAxisSnapDelta(getBoundsValues(bounds, "y"), targets.y, threshold)
    : 0;
  const snapped = {
    maxX: bounds.maxX + dx,
    maxY: bounds.maxY + dy,
    minX: bounds.minX + dx,
    minY: bounds.minY + dy,
  };

  return {
    delta: { x: dx, y: dy },
    guides: getBoundsGuides(snapped, targets, axes),
  };
};

/**
 * Snaps a single dragged point, as for a resize handle. Guides span `span`
 * (the resized object) across the snapped axis.
 */
export const snapPoint = (
  point: { x: number; y: number },
  targets: SnapTargets,
  {
    axes,
    span,
    threshold,
  }: { axes: SnapAxes; span: SnapBounds; threshold: number }
) => {
  const snapped = {
    x:
      point.x +
      (axes.x ? getAxisSnapDelta([point.x], targets.x, threshold) : 0),
    y:
      point.y +
      (axes.y ? getAxisSnapDelta([point.y], targets.y, threshold) : 0),
  };
  const guides: SnapGuide[] = [];

  if (axes.x) {
    addAxisGuides(
      guides,
      "x",
      { ...span, maxX: snapped.x, minX: snapped.x },
      targets.x
    );
  }

  if (axes.y) {
    addAxisGuides(
      guides,
      "y",
      { ...span, maxY: snapped.y, minY: snapped.y },
      targets.y
    );
  }

  return { guides, point: snapped };
};

const getBoundsValues = (bounds: SnapBounds, axis: "x" | "y") => {
  const min = axis === "x" ? bounds.minX : bounds.minY;
  const max = axis === "x" ? bounds.maxX : bounds.maxY;

  return [min, (min + max) / 2, max];
};

const getAxisSnapDelta = (
  values: number[],
  lines: SnapLine[],
  threshold: number
) => {
  let best = 0;
  let bestDistance = threshold;

  for (const value of values) {
    for (const line of lines) {
      const distance = Math.abs(line.value - value);

      if (distance <= bestDistance) {
        best = line.value - value;
        bestDistance = distance;
      }
    }
  }

  return best;
};

const getBoundsGuides = (
  bounds: SnapBounds,
  targets: SnapTargets,
  axes: SnapAxes
) => {
  const guides: SnapGuide[] = [];

  if (axes.x) {
    addAxisGuides(guides, "x", bounds, targets.x);
  }

  if (axes.y) {
    addAxisGuides(guides, "y", bounds, targets.y);
  }

  return guides;
};

const addAxisGuides = (
  guides: SnapGuide[],
  axis: "x" | "y",
  bounds: SnapBounds,
  lines: SnapLine[]
) => {
  const crossMin = axis === "x" ? bounds.minY : bounds.minX;
  const crossMax = axis === "x" ? bounds.maxY : bounds.maxX;
  const byPosition = new Map<number, SnapGuide>();

  for (const value of getBoundsValues(bounds, axis)) {
    for (const line of lines) {
      if (Math.abs(line.value - value) > ALIGNED_EPSILON) {
        continue;
      }

      const existing = byPosition.get(line.value);
      byPosition.set(line.value, {
        axis,
        end: Math.max(existing?.end ?? crossMax, line.end, crossMax),
        position: line.value,
        start: Math.min(existing?.start ?? crossMin, line.start, crossMin),
      });
    }
  }

  guides.push(...byPosition.values());
};
