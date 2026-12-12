import type { PathEditingPointRef } from "../../../../nodes/node-capabilities-types";

export const toPathPointKey = (point: PathEditingPointRef) => {
  return `${point.contourIndex}:${point.segmentIndex}`;
};

export const normalizePathPoint = (
  point: Partial<PathEditingPointRef> | null | undefined
): PathEditingPointRef | null => {
  if (
    !point ||
    typeof point.contourIndex !== "number" ||
    typeof point.segmentIndex !== "number"
  ) {
    return null;
  }

  return {
    contourIndex: point.contourIndex,
    segmentIndex: point.segmentIndex,
  };
};

export const isSamePathPoint = (
  a: PathEditingPointRef | null | undefined,
  b: PathEditingPointRef | null | undefined
) => {
  return Boolean(
    a &&
    b &&
    a.contourIndex === b.contourIndex &&
    a.segmentIndex === b.segmentIndex
  );
};

export const includesPathPoint = (
  points: readonly PathEditingPointRef[] | null | undefined,
  point: PathEditingPointRef | null | undefined
) => {
  return (points || []).some((currentPoint) => {
    return isSamePathPoint(currentPoint, point);
  });
};

export const normalizePathPointSelection = (
  points:
    | readonly (Partial<PathEditingPointRef> | null | undefined)[]
    | null
    | undefined,
  primaryPoint: Partial<PathEditingPointRef> | null | undefined = null
) => {
  const normalizedPoints: PathEditingPointRef[] = [];
  const seenKeys = new Set<string>();

  for (const point of points || []) {
    const normalizedPoint = normalizePathPoint(point);

    if (!normalizedPoint) {
      continue;
    }

    const key = toPathPointKey(normalizedPoint);

    if (seenKeys.has(key)) {
      continue;
    }

    seenKeys.add(key);
    normalizedPoints.push(normalizedPoint);
  }

  const normalizedPrimaryPoint = normalizePathPoint(primaryPoint);

  if (!normalizedPrimaryPoint) {
    return {
      pathEditingPoint:
        normalizedPoints.length === 1 ? normalizedPoints[0] || null : null,
      pathEditingPoints: normalizedPoints,
    };
  }

  const primaryKey = toPathPointKey(normalizedPrimaryPoint);

  if (!seenKeys.has(primaryKey)) {
    normalizedPoints.push(normalizedPrimaryPoint);
  }

  return {
    pathEditingPoint: normalizedPrimaryPoint,
    pathEditingPoints: normalizedPoints,
  };
};
