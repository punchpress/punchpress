import type {
  VectorContourDocument,
  VectorHandleDocument,
} from "@punchpress/punch-schema";

export const HANDLE_EPSILON = 0.01;

export const getHandleLength = (handle: VectorHandleDocument) => {
  return Math.hypot(handle.x, handle.y);
};

export const isZeroHandle = (handle: VectorHandleDocument) => {
  return getHandleLength(handle) <= HANDLE_EPSILON;
};

export const normalizeHandle = (handle: VectorHandleDocument) => {
  const length = getHandleLength(handle);

  if (length <= HANDLE_EPSILON) {
    return null;
  }

  return {
    x: handle.x / length,
    y: handle.y / length,
  };
};

export const scaleHandle = (
  direction: VectorHandleDocument,
  length: number
) => {
  return {
    x: direction.x * length,
    y: direction.y * length,
  };
};

export const invertHandle = (handle: VectorHandleDocument) => {
  return {
    x: -handle.x,
    y: -handle.y,
  };
};

export const cloneHandle = (handle: VectorHandleDocument) => {
  return {
    x: handle.x,
    y: handle.y,
  };
};

export const cloneSegment = (
  segment: VectorContourDocument["segments"][number]
) => {
  return {
    ...segment,
    handleIn: cloneHandle(segment.handleIn),
    handleOut: cloneHandle(segment.handleOut),
    point: cloneHandle(segment.point),
  };
};

export const constrainHandleAngle = (handle: VectorHandleDocument) => {
  const length = getHandleLength(handle);

  if (length <= HANDLE_EPSILON) {
    return handle;
  }

  const step = Math.PI / 4;
  const snappedAngle = Math.round(Math.atan2(handle.y, handle.x) / step) * step;
  const x = Math.cos(snappedAngle) * length;
  const y = Math.sin(snappedAngle) * length;

  return {
    x: Math.abs(x) <= HANDLE_EPSILON ? 0 : x,
    y: Math.abs(y) <= HANDLE_EPSILON ? 0 : y,
  };
};

export const getNeighborPoint = (
  contour: VectorContourDocument,
  segmentIndex: number,
  offset: -1 | 1
) => {
  const nextIndex = segmentIndex + offset;

  if (nextIndex >= 0 && nextIndex < contour.segments.length) {
    return contour.segments[nextIndex]?.point || null;
  }

  if (!contour.closed || contour.segments.length < 2) {
    return null;
  }

  return offset === -1
    ? contour.segments.at(-1)?.point || null
    : contour.segments[0]?.point || null;
};

export const getDragHandleRole = (
  contour: VectorContourDocument,
  segmentIndex: number,
  value: VectorHandleDocument
) => {
  const segment = contour.segments[segmentIndex];
  const dragDirection = normalizeHandle(value);

  if (!(segment && dragDirection)) {
    return "handleOut" as const;
  }

  const previousPoint = getNeighborPoint(contour, segmentIndex, -1);
  const nextPoint = getNeighborPoint(contour, segmentIndex, 1);
  const previousDirection = previousPoint
    ? normalizeHandle({
        x: previousPoint.x - segment.point.x,
        y: previousPoint.y - segment.point.y,
      })
    : null;
  const nextDirection = nextPoint
    ? normalizeHandle({
        x: nextPoint.x - segment.point.x,
        y: nextPoint.y - segment.point.y,
      })
    : null;

  if (!(previousDirection && nextDirection)) {
    if (previousDirection) {
      return "handleIn" as const;
    }

    return "handleOut" as const;
  }

  const previousScore =
    previousDirection.x * dragDirection.x +
    previousDirection.y * dragDirection.y;
  const nextScore =
    nextDirection.x * dragDirection.x + nextDirection.y * dragDirection.y;

  return previousScore > nextScore ? "handleIn" : "handleOut";
};

export const getDefaultSmoothHandleLength = (
  contour: VectorContourDocument,
  segmentIndex: number
) => {
  const segment = contour.segments[segmentIndex];

  if (!segment) {
    return 24;
  }

  const distances = [
    getNeighborPoint(contour, segmentIndex, -1),
    getNeighborPoint(contour, segmentIndex, 1),
  ]
    .filter((point): point is NonNullable<typeof point> => point !== null)
    .map((point) => {
      return Math.hypot(point.x - segment.point.x, point.y - segment.point.y);
    });

  if (distances.length === 0) {
    return 24;
  }

  return Math.max(
    distances.reduce((total, distance) => total + distance, 0) /
      distances.length /
      3,
    12
  );
};

export const getSmoothAxis = (
  contour: VectorContourDocument,
  segmentIndex: number,
  fallbackHandle?: VectorHandleDocument
) => {
  const segment = contour.segments[segmentIndex];

  if (!segment) {
    return { x: 1, y: 0 };
  }

  const normalizedFallback = fallbackHandle
    ? normalizeHandle(fallbackHandle)
    : null;

  if (normalizedFallback) {
    return normalizedFallback;
  }

  const existingOut = normalizeHandle(segment.handleOut);

  if (existingOut) {
    return existingOut;
  }

  const existingIn = normalizeHandle(segment.handleIn);

  if (existingIn) {
    return invertHandle(existingIn);
  }

  const previousPoint = getNeighborPoint(contour, segmentIndex, -1);
  const nextPoint = getNeighborPoint(contour, segmentIndex, 1);

  if (previousPoint && nextPoint) {
    const tangent = normalizeHandle({
      x: nextPoint.x - previousPoint.x,
      y: nextPoint.y - previousPoint.y,
    });

    if (tangent) {
      return tangent;
    }
  }

  if (nextPoint) {
    const tangent = normalizeHandle({
      x: nextPoint.x - segment.point.x,
      y: nextPoint.y - segment.point.y,
    });

    if (tangent) {
      return tangent;
    }
  }

  if (previousPoint) {
    const tangent = normalizeHandle({
      x: segment.point.x - previousPoint.x,
      y: segment.point.y - previousPoint.y,
    });

    if (tangent) {
      return tangent;
    }
  }

  return { x: 1, y: 0 };
};
