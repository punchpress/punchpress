import type { VectorContourDocument } from "@punchpress/punch-schema";
import { normalizeCornerRadius } from "../../primitives/corner-radius";
import {
  clampNumber,
  getHandleLength,
  getLineIntersection,
  getPointDistance,
  getRoundCornerHandleLength,
  getUnitVector,
  getVectorCornerKey,
  hasHandle,
} from "./vector-corner-controls-shared";
import {
  getNextVectorSegmentIndex,
  getPreviousVectorSegmentIndex,
} from "./vector-curve";
import type { DetectedVectorCornerControl } from "./vector-types";

const MIN_CORNER_ANGLE = 0.001;

const getDetectedRoundCornerNeighbors = (
  contour: VectorContourDocument,
  startIndex: number
) => {
  const startSegment = contour?.segments?.[startIndex];
  const previousIndex = getPreviousVectorSegmentIndex(contour, startIndex);
  const endIndex = getNextVectorSegmentIndex(contour, startIndex);
  const nextIndex =
    typeof endIndex === "number" && endIndex >= 0
      ? getNextVectorSegmentIndex(contour, endIndex)
      : -1;
  const previousSegment =
    previousIndex >= 0 ? contour.segments[previousIndex] : null;
  const endSegment = endIndex >= 0 ? contour.segments[endIndex] : null;
  const nextSegment = nextIndex >= 0 ? contour.segments[nextIndex] : null;

  if (!(startSegment && previousSegment && endSegment && nextSegment)) {
    return null;
  }

  if (
    hasHandle(startSegment.handleIn) ||
    !hasHandle(startSegment.handleOut) ||
    !hasHandle(endSegment.handleIn) ||
    hasHandle(endSegment.handleOut) ||
    hasHandle(previousSegment.handleOut) ||
    hasHandle(nextSegment.handleIn)
  ) {
    return null;
  }

  return {
    endIndex,
    endSegment,
    nextIndex,
    nextSegment,
    previousIndex,
    previousSegment,
    startSegment,
  };
};

const getDetectedVectorRoundCornerControlFromStart = (
  contour: VectorContourDocument,
  contourIndex: number,
  startIndex: number,
  selectedSegmentIndex = startIndex
): DetectedVectorCornerControl | null => {
  const neighbors = getDetectedRoundCornerNeighbors(contour, startIndex);

  if (!neighbors) {
    return null;
  }

  const {
    endIndex,
    endSegment,
    nextIndex,
    nextSegment,
    previousIndex,
    previousSegment,
    startSegment,
  } = neighbors;

  const startTowardCorner = getUnitVector({
    x: startSegment.point.x - previousSegment.point.x,
    y: startSegment.point.y - previousSegment.point.y,
  });
  const endTowardCorner = getUnitVector({
    x: endSegment.point.x - nextSegment.point.x,
    y: endSegment.point.y - nextSegment.point.y,
  });

  if (!(startTowardCorner && endTowardCorner)) {
    return null;
  }

  const virtualCorner = getLineIntersection(
    startSegment.point,
    startTowardCorner,
    endSegment.point,
    endTowardCorner
  );

  if (!(
    virtualCorner &&
    virtualCorner.distanceA > 0.0001 &&
    virtualCorner.distanceB > 0.0001
  )) {
    return null;
  }

  if (Math.abs(virtualCorner.distanceA - virtualCorner.distanceB) > 0.5) {
    return null;
  }

  const startSideDirection = getUnitVector({
    x: startSegment.point.x - virtualCorner.point.x,
    y: startSegment.point.y - virtualCorner.point.y,
  });
  const endSideDirection = getUnitVector({
    x: endSegment.point.x - virtualCorner.point.x,
    y: endSegment.point.y - virtualCorner.point.y,
  });

  if (!(startSideDirection && endSideDirection)) {
    return null;
  }

  const cornerAngle = Math.acos(
    clampNumber(
      startSideDirection.x * endSideDirection.x +
        startSideDirection.y * endSideDirection.y,
      -1,
      1
    )
  );
  const bisector = getUnitVector({
    x: startSideDirection.x + endSideDirection.x,
    y: startSideDirection.y + endSideDirection.y,
  });

  if (!(
    bisector &&
    Number.isFinite(cornerAngle) &&
    cornerAngle > MIN_CORNER_ANGLE &&
    Math.abs(Math.PI - cornerAngle) > MIN_CORNER_ANGLE
  )) {
    return null;
  }

  const currentRadius = normalizeCornerRadius(
    virtualCorner.distanceA * Math.tan(cornerAngle / 2)
  );
  const expectedHandleLength = getRoundCornerHandleLength(
    cornerAngle,
    currentRadius
  );
  const startHandleDirection = getUnitVector(startSegment.handleOut);
  const endHandleDirection = getUnitVector(endSegment.handleIn);

  if (!(startHandleDirection && endHandleDirection)) {
    return null;
  }

  const startAlignment =
    startHandleDirection.x * startTowardCorner.x +
    startHandleDirection.y * startTowardCorner.y;
  const endAlignment =
    endHandleDirection.x * endTowardCorner.x +
    endHandleDirection.y * endTowardCorner.y;

  if (
    startAlignment < 0.999 ||
    endAlignment < 0.999 ||
    Math.abs(getHandleLength(startSegment.handleOut) - expectedHandleLength) >
      0.5 ||
    Math.abs(getHandleLength(endSegment.handleIn) - expectedHandleLength) > 0.5
  ) {
    return null;
  }

  const maxCutDistance = Math.min(
    getPointDistance(virtualCorner.point, previousSegment.point),
    getPointDistance(virtualCorner.point, nextSegment.point)
  );

  return {
    anchor: virtualCorner.point,
    bisector,
    cornerAngle,
    contourIndex,
    currentRadius,
    endIndex,
    kind: "detected",
    key: getVectorCornerKey(contourIndex, startIndex),
    maxRadius: normalizeCornerRadius(
      maxCutDistance * Math.tan(cornerAngle / 2)
    ),
    nextIndex,
    previousIndex,
    selectedSegmentIndex,
    startIndex,
    virtualCorner: virtualCorner.point,
  };
};

export const getDetectedVectorRoundCornerControl = (
  contours: readonly VectorContourDocument[] | null | undefined,
  contourIndex: number,
  segmentIndex: number
): DetectedVectorCornerControl | null => {
  const contour = contours?.[contourIndex];

  if (!(contour && typeof segmentIndex === "number")) {
    return null;
  }

  return (
    getDetectedVectorRoundCornerControlFromStart(
      contour,
      contourIndex,
      segmentIndex
    ) ||
    getDetectedVectorRoundCornerControlFromStart(
      contour,
      contourIndex,
      getPreviousVectorSegmentIndex(contour, segmentIndex),
      segmentIndex
    )
  );
};
