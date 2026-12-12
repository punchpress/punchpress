import type {
  VectorContourDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import {
  CURVE_ENDPOINT_EPSILON,
  cloneSegment,
  findNearestCurveParameter,
  getCurveControlPoints,
  getCurveCount,
  getCurvePointAt,
  getDistance,
  getPointType,
  isStraightLineCurve,
  lerpPoint,
  type VectorPointDocument,
} from "./point-insert-curve";

export const findVectorPathInsertTarget = (
  contours: VectorContourDocument[],
  point: VectorPointDocument,
  tolerance: number
) => {
  let bestTarget: null | {
    contourIndex: number;
    curveIndex: number;
    distance: number;
    t: number;
  } = null;

  for (const [contourIndex, contour] of contours.entries()) {
    const curveCount = getCurveCount(contour);

    for (let curveIndex = 0; curveIndex < curveCount; curveIndex += 1) {
      const t = findNearestCurveParameter(contour, curveIndex, point);

      if (t <= CURVE_ENDPOINT_EPSILON || t >= 1 - CURVE_ENDPOINT_EPSILON) {
        continue;
      }

      const curvePoint = getCurvePointAt(contour, curveIndex, t);

      if (!curvePoint) {
        continue;
      }

      const distance = getDistance(curvePoint, point);

      if (
        distance > tolerance ||
        (bestTarget && distance >= bestTarget.distance)
      ) {
        continue;
      }

      bestTarget = {
        contourIndex,
        curveIndex,
        distance,
        t,
      };
    }
  }

  if (!bestTarget) {
    return null;
  }

  return {
    contourIndex: bestTarget.contourIndex,
    curveIndex: bestTarget.curveIndex,
    t: bestTarget.t,
  };
};

export const splitVectorContourAtParameter = (
  contour: VectorContourDocument,
  target: {
    contourIndex: number;
    curveIndex: number;
    t: number;
  }
) => {
  const controlPoints = getCurveControlPoints(contour, target.curveIndex);

  if (!controlPoints) {
    return null;
  }

  if (isStraightLineCurve(controlPoints)) {
    const segments = contour.segments.map(cloneSegment);
    const insertIndex =
      controlPoints.nextIndex === 0 ? segments.length : controlPoints.nextIndex;

    segments.splice(insertIndex, 0, {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: lerpPoint(controlPoints.p0, controlPoints.p3, target.t),
      pointType: "corner",
    });

    return {
      contourIndex: target.contourIndex,
      segmentIndex: insertIndex,
      segments,
    };
  }

  const q0 = lerpPoint(controlPoints.p0, controlPoints.p1, target.t);
  const q1 = lerpPoint(controlPoints.p1, controlPoints.p2, target.t);
  const q2 = lerpPoint(controlPoints.p2, controlPoints.p3, target.t);
  const r0 = lerpPoint(q0, q1, target.t);
  const r1 = lerpPoint(q1, q2, target.t);
  const point = lerpPoint(r0, r1, target.t);
  const segments = contour.segments.map(cloneSegment);
  const insertIndex =
    controlPoints.nextIndex === 0 ? segments.length : controlPoints.nextIndex;
  const insertedSegment: VectorSegmentDocument = {
    handleIn: {
      x: r0.x - point.x,
      y: r0.y - point.y,
    },
    handleOut: {
      x: r1.x - point.x,
      y: r1.y - point.y,
    },
    point,
    pointType: "corner",
  };

  insertedSegment.pointType = getPointType(insertedSegment);
  segments[target.curveIndex] = {
    ...segments[target.curveIndex],
    handleOut: {
      x: q0.x - controlPoints.p0.x,
      y: q0.y - controlPoints.p0.y,
    },
  };
  segments[controlPoints.nextIndex] = {
    ...segments[controlPoints.nextIndex],
    handleIn: {
      x: q2.x - controlPoints.p3.x,
      y: q2.y - controlPoints.p3.y,
    },
  };
  segments.splice(insertIndex, 0, insertedSegment);

  return {
    contourIndex: target.contourIndex,
    segmentIndex: insertIndex,
    segments,
  };
};

export const insertVectorPoint = (
  contours: VectorContourDocument[],
  target: {
    contourIndex: number;
    segments: VectorSegmentDocument[];
  }
) => {
  return contours.map((contour, contourIndex) => {
    if (contourIndex !== target.contourIndex) {
      return contour;
    }

    return {
      ...contour,
      segments: target.segments.map(cloneSegment),
    };
  });
};
