import type {
  VectorHandleDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import type { Point } from "../../primitives/geometry-types";
import type { VectorCornerRadiusDescriptor } from "./vector-types";

const HANDLE_EPSILON = 0.01;

export const clampNumber = (value: number, min: number, max: number) => {
  return Math.min(max, Math.max(min, value));
};

export const getPointDistance = (from: Point, to: Point) => {
  return Math.hypot(to.x - from.x, to.y - from.y);
};

export const getUnitVector = (point: Point): Point | null => {
  const length = Math.hypot(point.x, point.y);

  if (length <= 0.0001) {
    return null;
  }

  return {
    x: point.x / length,
    y: point.y / length,
  };
};

export const hasHandle = (handle: VectorHandleDocument | null | undefined) => {
  return Boolean(
    handle &&
    (Math.abs(handle.x) > HANDLE_EPSILON || Math.abs(handle.y) > HANDLE_EPSILON)
  );
};

export const getHandleLength = (handle: VectorHandleDocument) => {
  return Math.hypot(handle.x, handle.y);
};

export const cloneHandle = (
  handle: VectorHandleDocument
): VectorHandleDocument => {
  return {
    x: handle.x,
    y: handle.y,
  };
};

export const getRelativeHandle = (
  from: Point,
  to: Point
): VectorHandleDocument => {
  return {
    x: to.x - from.x,
    y: to.y - from.y,
  };
};

export const cloneSegment = (
  segment: VectorSegmentDocument
): VectorSegmentDocument => {
  return {
    ...segment,
    handleIn: cloneHandle(segment.handleIn),
    handleOut: cloneHandle(segment.handleOut),
    point: cloneHandle(segment.point),
  };
};

export const getLineIntersection = (
  pointA: Point,
  directionA: Point,
  pointB: Point,
  directionB: Point
) => {
  const determinant = directionA.x * directionB.y - directionA.y * directionB.x;

  if (Math.abs(determinant) <= 0.0001) {
    return null;
  }

  const delta = {
    x: pointB.x - pointA.x,
    y: pointB.y - pointA.y,
  };
  const distanceA =
    (delta.x * directionB.y - delta.y * directionB.x) / determinant;
  const distanceB =
    (delta.x * directionA.y - delta.y * directionA.x) / determinant;

  return {
    distanceA,
    distanceB,
    point: {
      x: pointA.x + directionA.x * distanceA,
      y: pointA.y + directionA.y * distanceA,
    },
  };
};

export const getVectorCornerKey = (
  contourIndex: number,
  segmentIndex: number
) => {
  return `vector:${contourIndex}:${segmentIndex}`;
};

export const getRoundCornerHandleLength = (
  cornerAngle: number,
  radius: number
) => {
  const turnAngle = Math.PI - cornerAngle;

  return (4 / 3) * Math.tan(turnAngle / 4) * Math.max(radius, 0);
};

export const getCornerCutDistanceForRadius = (
  control: VectorCornerRadiusDescriptor | null | undefined,
  radius: number
) => {
  if (!control) {
    return 0;
  }

  return radius / Math.tan(control.cornerAngle / 2);
};

export const getCornerCutDistance = (
  control: VectorCornerRadiusDescriptor | null | undefined
) => {
  return getCornerCutDistanceForRadius(control, control?.currentRadius ?? 0);
};
