import type { VectorHandleDocument } from "@punchpress/punch-schema";
import type { Point } from "../primitives/geometry-types";
import type { VectorCurve } from "./vector-types";

export const DIRECTION_EPSILON = 0.0001;
export const HANDLE_EPSILON = 0.01;

export const clampNumber = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export const lerpPoint = (
  from: Point | VectorHandleDocument,
  to: Point | VectorHandleDocument,
  t: number
): Point => ({
  x: from.x + (to.x - from.x) * t,
  y: from.y + (to.y - from.y) * t,
});

export const getDistance = (
  a: Point | VectorHandleDocument,
  b: Point | VectorHandleDocument
) => Math.hypot(a.x - b.x, a.y - b.y);

export const getDistanceToLine = (
  point: Point,
  lineStart: Point,
  lineEnd: Point
) => {
  const denominator = Math.hypot(
    lineEnd.x - lineStart.x,
    lineEnd.y - lineStart.y
  );

  if (denominator <= DIRECTION_EPSILON) {
    return getDistance(point, lineStart);
  }

  const numerator = Math.abs(
    (lineEnd.y - lineStart.y) * point.x -
      (lineEnd.x - lineStart.x) * point.y +
      lineEnd.x * lineStart.y -
      lineEnd.y * lineStart.x
  );

  return numerator / denominator;
};

export const splitVectorCurveAt = (curve: VectorCurve, t: number) => {
  const q0 = lerpPoint(curve.p0, curve.p1, t);
  const q1 = lerpPoint(curve.p1, curve.p2, t);
  const q2 = lerpPoint(curve.p2, curve.p3, t);
  const r0 = lerpPoint(q0, q1, t);
  const r1 = lerpPoint(q1, q2, t);
  const s = lerpPoint(r0, r1, t);

  return {
    left: { p0: curve.p0, p1: q0, p2: r0, p3: s },
    right: { p0: s, p1: r1, p2: q2, p3: curve.p3 },
  };
};

export const getVectorSubcurve = (
  curve: VectorCurve,
  startT: number,
  endT: number
): VectorCurve | null => {
  const clampedStartT = clampNumber(startT, 0, 1);
  const clampedEndT = clampNumber(endT, clampedStartT, 1);

  if (clampedEndT - clampedStartT <= DIRECTION_EPSILON) {
    return null;
  }

  let nextCurve = curve;
  let nextEndT = clampedEndT;

  if (clampedStartT > 0) {
    nextCurve = splitVectorCurveAt(nextCurve, clampedStartT).right;
    nextEndT = (clampedEndT - clampedStartT) / (1 - clampedStartT);
  }

  if (nextEndT < 1) {
    return splitVectorCurveAt(nextCurve, nextEndT).left;
  }

  return nextCurve;
};

export const isVectorCurveEffectivelyLine = (curve: VectorCurve) =>
  getDistanceToLine(curve.p1, curve.p0, curve.p3) <= HANDLE_EPSILON &&
  getDistanceToLine(curve.p2, curve.p0, curve.p3) <= HANDLE_EPSILON;
