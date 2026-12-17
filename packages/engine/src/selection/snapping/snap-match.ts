import type { SnapBounds, SnapLine, SnapTargets } from "./snap-targets";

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

export const snapBounds = (
  bounds: SnapBounds,
  targets: SnapTargets,
  {
    axes = { x: true, y: true },
    threshold,
  }: { axes?: SnapAxes; threshold: number }
) => {
  const sorted = Boolean(targets.sorted);
  const dx = axes.x
    ? getAxisSnapDelta(
        getBoundsValues(bounds, "x"),
        targets.x,
        threshold,
        sorted
      )
    : 0;
  const dy = axes.y
    ? getAxisSnapDelta(
        getBoundsValues(bounds, "y"),
        targets.y,
        threshold,
        sorted
      )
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

export const snapPoint = (
  point: { x: number; y: number },
  targets: SnapTargets,
  {
    axes,
    span,
    threshold,
  }: { axes: SnapAxes; span: SnapBounds; threshold: number }
) => {
  const sorted = Boolean(targets.sorted);
  const snapped = {
    x:
      point.x +
      (axes.x ? getAxisSnapDelta([point.x], targets.x, threshold, sorted) : 0),
    y:
      point.y +
      (axes.y ? getAxisSnapDelta([point.y], targets.y, threshold, sorted) : 0),
  };
  const guides: SnapGuide[] = [];

  if (axes.x) {
    addAxisGuides(
      guides,
      "x",
      { ...span, maxX: snapped.x, minX: snapped.x },
      targets.x,
      sorted
    );
  }

  if (axes.y) {
    addAxisGuides(
      guides,
      "y",
      { ...span, maxY: snapped.y, minY: snapped.y },
      targets.y,
      sorted
    );
  }

  return { guides, point: snapped };
};

const getBoundsValues = (bounds: SnapBounds, axis: "x" | "y") => {
  const min = axis === "x" ? bounds.minX : bounds.minY;
  const max = axis === "x" ? bounds.maxX : bounds.maxY;

  return [min, (min + max) / 2, max];
};

const lowerBound = (lines: SnapLine[], minValue: number): number => {
  let low = 0;
  let high = lines.length;

  while (low < high) {
    const mid = (low + high) >>> 1;
    if (lines[mid].value < minValue) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return low;
};

const getAxisSnapDelta = (
  values: number[],
  lines: SnapLine[],
  threshold: number,
  sorted: boolean
) => {
  let best = 0;
  let bestDistance = threshold;

  for (const value of values) {
    if (sorted) {
      const upper = value + bestDistance;
      let index = lowerBound(lines, value - bestDistance);

      while (index < lines.length && lines[index].value <= upper) {
        const line = lines[index];
        const distance = Math.abs(line.value - value);
        if (distance <= bestDistance) {
          best = line.value - value;
          bestDistance = distance;
        }
        index += 1;
      }
      continue;
    }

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
  const sorted = Boolean(targets.sorted);

  if (axes.x) {
    addAxisGuides(guides, "x", bounds, targets.x, sorted);
  }

  if (axes.y) {
    addAxisGuides(guides, "y", bounds, targets.y, sorted);
  }

  return guides;
};

const recordAxisGuide = (
  byPosition: Map<number, SnapGuide>,
  axis: "x" | "y",
  line: SnapLine,
  crossMin: number,
  crossMax: number
) => {
  const existing = byPosition.get(line.value);
  byPosition.set(line.value, {
    axis,
    end: Math.max(existing?.end ?? crossMax, line.end, crossMax),
    position: line.value,
    start: Math.min(existing?.start ?? crossMin, line.start, crossMin),
  });
};

const addAxisGuides = (
  guides: SnapGuide[],
  axis: "x" | "y",
  bounds: SnapBounds,
  lines: SnapLine[],
  sorted: boolean
) => {
  const crossMin = axis === "x" ? bounds.minY : bounds.minX;
  const crossMax = axis === "x" ? bounds.maxY : bounds.maxX;
  const byPosition = new Map<number, SnapGuide>();

  for (const value of getBoundsValues(bounds, axis)) {
    if (sorted) {
      const upper = value + ALIGNED_EPSILON;
      let index = lowerBound(lines, value - ALIGNED_EPSILON);

      while (index < lines.length && lines[index].value <= upper) {
        recordAxisGuide(byPosition, axis, lines[index], crossMin, crossMax);
        index += 1;
      }
      continue;
    }

    for (const line of lines) {
      if (Math.abs(line.value - value) > ALIGNED_EPSILON) {
        continue;
      }

      recordAxisGuide(byPosition, axis, line, crossMin, crossMax);
    }
  }

  guides.push(...byPosition.values());
};
