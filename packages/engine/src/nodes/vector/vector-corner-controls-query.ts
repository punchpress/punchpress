import type { VectorContourDocument } from "@punchpress/punch-schema";
import {
  areCornerRadiiEquivalent,
  clampCornerRadius,
  normalizeCornerRadius,
} from "../../primitives/corner-radius";
import type { PathEditingPointRef } from "../node-capabilities-types";
import { getDetectedVectorRoundCornerControl } from "./vector-corner-controls-detected";
import {
  clampNumber,
  getUnitVector,
  getVectorCornerKey,
  hasHandle,
} from "./vector-corner-controls-shared";
import {
  getNextVectorSegmentIndex,
  getPreviousVectorSegmentIndex,
  getVectorCurveControlPoints,
  getVectorCurveLength,
  getVectorCurveParameterAtDistance,
  getVectorCurvePointAt,
  isVectorCurveEffectivelyLine,
} from "./vector-curve";
import type {
  SharpVectorSegmentCornerControl,
  VectorCornerControl,
} from "./vector-types";

type ContoursInput = readonly VectorContourDocument[] | null | undefined;
type PointsInput = readonly PathEditingPointRef[] | null | undefined;

const MIN_CORNER_ANGLE = 0.001;
const CORNER_DIRECTION_SAMPLE_DISTANCE = 12;

const getCornerSide = (
  contour: VectorContourDocument,
  segmentIndex: number,
  side: "previous" | "next"
) => {
  const curveIndex =
    side === "previous"
      ? getPreviousVectorSegmentIndex(contour, segmentIndex)
      : segmentIndex;
  const curve =
    curveIndex >= 0 ? getVectorCurveControlPoints(contour, curveIndex) : null;

  if (!curve) {
    return null;
  }

  const curveLength = getVectorCurveLength(curve);

  if (curveLength <= 0.0001) {
    return null;
  }

  const anchor = side === "previous" ? curve.p3 : curve.p0;
  const sampleDistance = Math.min(
    curveLength / 4,
    CORNER_DIRECTION_SAMPLE_DISTANCE
  );
  const t = getVectorCurveParameterAtDistance(curve, sampleDistance, {
    fromEnd: side === "previous",
  });
  const samplePoint = getVectorCurvePointAt(curve, t);
  const direction = getUnitVector({
    x: samplePoint.x - anchor.x,
    y: samplePoint.y - anchor.y,
  });

  if (!direction) {
    return null;
  }

  return { curve, curveLength, direction };
};

export const getVectorSegmentCornerControl = (
  contour: VectorContourDocument | null | undefined,
  segmentIndex: number
): SharpVectorSegmentCornerControl | null => {
  const segment = contour?.segments?.[segmentIndex];

  if (!(contour && segment && segment.pointType === "corner")) {
    return null;
  }

  const previousIndex = getPreviousVectorSegmentIndex(contour, segmentIndex);
  const nextIndex = getNextVectorSegmentIndex(contour, segmentIndex);

  if (previousIndex < 0 || nextIndex < 0) {
    return null;
  }

  if (hasHandle(segment.handleIn) || hasHandle(segment.handleOut)) {
    return null;
  }

  const previousSide = getCornerSide(contour, segmentIndex, "previous");
  const nextSide = getCornerSide(contour, segmentIndex, "next");

  if (!(previousSide && nextSide)) {
    return null;
  }

  if (!(
    isVectorCurveEffectivelyLine(previousSide.curve) &&
    isVectorCurveEffectivelyLine(nextSide.curve)
  )) {
    return null;
  }

  const cornerAngle = Math.acos(
    clampNumber(
      previousSide.direction.x * nextSide.direction.x +
        previousSide.direction.y * nextSide.direction.y,
      -1,
      1
    )
  );
  const bisector = getUnitVector({
    x: previousSide.direction.x + nextSide.direction.x,
    y: previousSide.direction.y + nextSide.direction.y,
  });

  if (!(
    bisector &&
    Number.isFinite(cornerAngle) &&
    cornerAngle > MIN_CORNER_ANGLE &&
    Math.abs(Math.PI - cornerAngle) > MIN_CORNER_ANGLE
  )) {
    return null;
  }

  const maxCutDistance =
    Math.min(previousSide.curveLength, nextSide.curveLength) / 2;
  const maxRadius = maxCutDistance * Math.tan(cornerAngle / 2);

  return {
    anchor: segment.point,
    bisector,
    cornerAngle,
    currentRadius: 0,
    kind: "sharp",
    maxRadius: normalizeCornerRadius(maxRadius),
    nextCurve: nextSide.curve,
    nextCurveLength: nextSide.curveLength,
    nextDirection: nextSide.direction,
    previousCurve: previousSide.curve,
    previousCurveLength: previousSide.curveLength,
    previousDirection: previousSide.direction,
    segmentIndex,
  };
};

export const canVectorSegmentHaveLiveCorner = (
  contour: VectorContourDocument | null | undefined,
  segmentIndex: number
) => Boolean(getVectorSegmentCornerControl(contour, segmentIndex));

export const getVectorPointCornerDescriptor = (
  contours: ContoursInput,
  point: PathEditingPointRef | null | undefined
): VectorCornerControl | null => {
  const contourIndex = point?.contourIndex;
  const segmentIndex = point?.segmentIndex;
  const contour =
    typeof contourIndex === "number" ? contours?.[contourIndex] : null;

  if (!(
    contour &&
    typeof contourIndex === "number" &&
    typeof segmentIndex === "number"
  )) {
    return null;
  }

  const sharpControl = getVectorSegmentCornerControl(contour, segmentIndex);

  if (sharpControl) {
    return {
      ...sharpControl,
      contourIndex,
      key: getVectorCornerKey(contourIndex, segmentIndex),
    };
  }

  return getDetectedVectorRoundCornerControl(
    contours,
    contourIndex,
    segmentIndex
  );
};

export const getVectorPointCornerRadius = (
  contours: ContoursInput,
  point: PathEditingPointRef | null | undefined
) =>
  clampCornerRadius(
    getVectorPointCornerDescriptor(contours, point)?.currentRadius ?? 0
  );

export const canRoundVectorPoint = (
  contours: ContoursInput,
  point: PathEditingPointRef | null | undefined
) => Boolean(getVectorPointCornerDescriptor(contours, point));

export const getRoundableVectorPoints = (
  contours: ContoursInput
): PathEditingPointRef[] => {
  if (!contours?.length) {
    return [];
  }

  const seenCornerKeys = new Set<string>();

  return contours.flatMap((contour, contourIndex) =>
    contour.segments.flatMap((_, segmentIndex) => {
      const descriptor = getVectorPointCornerDescriptor(contours, {
        contourIndex,
        segmentIndex,
      });

      if (!(descriptor && !seenCornerKeys.has(descriptor.key))) {
        return [];
      }

      seenCornerKeys.add(descriptor.key);
      return [{ contourIndex, segmentIndex }];
    })
  );
};

export const getEligibleVectorCornerPoints = (
  contours: ContoursInput,
  points: PointsInput = null
): PathEditingPointRef[] => {
  if (!points?.length) {
    return getRoundableVectorPoints(contours);
  }

  const seenCornerKeys = new Set<string>();

  return points.filter((point) => {
    const descriptor = getVectorPointCornerDescriptor(contours, point);

    if (!(descriptor && !seenCornerKeys.has(descriptor.key))) {
      return false;
    }

    seenCornerKeys.add(descriptor.key);
    return true;
  });
};

export const getVectorPointCornerControl = (
  contours: ContoursInput,
  point: PathEditingPointRef | null | undefined
) => getVectorPointCornerDescriptor(contours, point);

export const getVectorCornerRadiusSummary = (
  contours: ContoursInput,
  points: PointsInput = null
) => {
  const eligiblePoints = getEligibleVectorCornerPoints(contours, points);

  if (eligiblePoints.length === 0) {
    return null;
  }

  const controls = eligiblePoints
    .map((point) => getVectorPointCornerControl(contours, point))
    .filter((control): control is VectorCornerControl => control !== null);
  const values = controls.map((control) =>
    clampCornerRadius(control.currentRadius)
  );
  const [firstValue = 0] = values;
  const isMixed = values.some(
    (value) => !areCornerRadiiEquivalent(value, firstValue)
  );
  const max = controls.reduce(
    (currentMax, control) =>
      Math.max(currentMax, clampCornerRadius(control.maxRadius)),
    0
  );
  const value = isMixed
    ? null
    : normalizeCornerRadius(
        values.reduce((sum, currentValue) => sum + currentValue, 0) /
          Math.max(values.length, 1)
      );

  return {
    eligibleCount: eligiblePoints.length,
    isMixed,
    max: normalizeCornerRadius(max),
    value,
  };
};

export const getUniformVectorCornerRadius = (contours: ContoursInput) => {
  const summary = getVectorCornerRadiusSummary(contours);

  if (!(summary && !summary.isMixed)) {
    return null;
  }

  return summary.value ?? 0;
};
