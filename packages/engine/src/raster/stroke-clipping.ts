import type {
  RasterPoint,
  RasterStrokeContext,
  RasterTarget,
} from "./contracts";

export interface ClipBounds {
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
}

export const clipRasterSegmentToTarget = ({
  end,
  radius,
  start,
  target,
}: {
  end: RasterPoint;
  radius: number;
  start: RasterPoint;
  target: RasterTarget;
}) => {
  const writableBounds = target.writableBounds || target.bounds;
  const clipBounds: ClipBounds = {
    maxX: writableBounds.x + writableBounds.width + radius,
    maxY: writableBounds.y + writableBounds.height + radius,
    minX: writableBounds.x - radius,
    minY: writableBounds.y - radius,
  };
  const boundsClipped = clipSegment(start, end, clipBounds);

  return boundsClipped && target.writablePolygon
    ? clipSegmentToConvexPolygon(
        boundsClipped.start,
        boundsClipped.end,
        target.writablePolygon,
        radius
      )
    : boundsClipped;
};

export const containsTargetPoint = (
  context: Readonly<RasterStrokeContext>,
  bounds: ClipBounds,
  point: RasterPoint,
  radius: number
) =>
  containsPoint(bounds, point) &&
  (!context.target.writablePolygon ||
    isPointInsideExpandedConvexPolygon(
      point,
      context.target.writablePolygon,
      radius
    ));

const getPolygonOrientation = (polygon: readonly Readonly<RasterPoint>[]) => {
  let area = 0;

  for (let index = 0; index < polygon.length; index += 1) {
    const point = polygon[index];
    const next = polygon[(index + 1) % polygon.length];

    area += point.x * next.y - next.x * point.y;
  }

  return area >= 0 ? 1 : -1;
};

const isPointInsideExpandedConvexPolygon = (
  point: RasterPoint,
  polygon: readonly Readonly<RasterPoint>[],
  radius: number
) => {
  const orientation = getPolygonOrientation(polygon);

  return polygon.every((edgeStart, index) => {
    const edgeEnd = polygon[(index + 1) % polygon.length];
    const edgeX = edgeEnd.x - edgeStart.x;
    const edgeY = edgeEnd.y - edgeStart.y;
    const cross =
      edgeX * (point.y - edgeStart.y) - edgeY * (point.x - edgeStart.x);

    return orientation * cross + radius * Math.hypot(edgeX, edgeY) >= 0;
  });
};

const clipSegmentToConvexPolygon = (
  start: RasterPoint,
  end: RasterPoint,
  polygon: readonly Readonly<RasterPoint>[],
  radius: number
) => {
  const orientation = getPolygonOrientation(polygon);
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  let enter = 0;
  let exit = 1;

  for (let index = 0; index < polygon.length; index += 1) {
    const edgeStart = polygon[index];
    const edgeEnd = polygon[(index + 1) % polygon.length];
    const edgeX = edgeEnd.x - edgeStart.x;
    const edgeY = edgeEnd.y - edgeStart.y;
    const edgeLength = Math.hypot(edgeX, edgeY);
    const startDistance =
      orientation *
        (edgeX * (start.y - edgeStart.y) - edgeY * (start.x - edgeStart.x)) +
      radius * edgeLength;
    const direction = orientation * (edgeX * deltaY - edgeY * deltaX);

    if (Math.abs(direction) <= Number.EPSILON) {
      if (startDistance < 0) {
        return null;
      }
      continue;
    }

    const ratio = -startDistance / direction;

    if (direction > 0) {
      enter = Math.max(enter, ratio);
    } else {
      exit = Math.min(exit, ratio);
    }

    if (enter > exit) {
      return null;
    }
  }

  return {
    end: {
      x: start.x + deltaX * Math.min(1, exit),
      y: start.y + deltaY * Math.min(1, exit),
    },
    start: {
      x: start.x + deltaX * Math.max(0, enter),
      y: start.y + deltaY * Math.max(0, enter),
    },
  };
};

const containsPoint = (bounds: ClipBounds, point: RasterPoint) =>
  point.x >= bounds.minX &&
  point.x <= bounds.maxX &&
  point.y >= bounds.minY &&
  point.y <= bounds.maxY;

const clipSegment = (
  start: RasterPoint,
  end: RasterPoint,
  bounds: ClipBounds
) => {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  let enter = 0;
  let exit = 1;
  const tests = [
    [-deltaX, start.x - bounds.minX],
    [deltaX, bounds.maxX - start.x],
    [-deltaY, start.y - bounds.minY],
    [deltaY, bounds.maxY - start.y],
  ] as const;

  for (const [direction, distance] of tests) {
    if (direction === 0) {
      if (distance < 0) {
        return null;
      }
      continue;
    }

    const ratio = distance / direction;
    if (direction < 0) {
      enter = Math.max(enter, ratio);
    } else {
      exit = Math.min(exit, ratio);
    }

    if (enter > exit) {
      return null;
    }
  }

  return {
    end: {
      x: start.x + deltaX * exit,
      y: start.y + deltaY * exit,
    },
    start: {
      x: start.x + deltaX * enter,
      y: start.y + deltaY * enter,
    },
  };
};
