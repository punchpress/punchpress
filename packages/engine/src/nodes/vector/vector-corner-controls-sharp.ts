import type {
  VectorContourDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import { clampCornerRadius } from "../primitives/corner-radius";
import {
  clampNumber,
  cloneHandle,
  cloneSegment,
  getRelativeHandle,
} from "./vector-corner-controls-shared";
import {
  getNextVectorSegmentIndex,
  getPreviousVectorSegmentIndex,
} from "./vector-curve";
import type { SharpVectorCornerControl } from "./vector-types";

const getSharpVectorRoundCornerGeometry = (
  descriptor: SharpVectorCornerControl | null | undefined,
  cornerRadius: number
) => {
  if (descriptor?.kind !== "sharp") {
    return null;
  }

  const requestedCutDistance =
    cornerRadius / Math.tan(descriptor.cornerAngle / 2);
  const maxCutDistance =
    Math.min(descriptor.previousCurveLength, descriptor.nextCurveLength) / 2;
  const cutDistance = clampNumber(requestedCutDistance, 0, maxCutDistance);

  if (cutDistance <= 0.0001) {
    return null;
  }

  const appliedRadius = cutDistance * Math.tan(descriptor.cornerAngle / 2);
  const turnAngle = Math.PI - descriptor.cornerAngle;
  const handleLength =
    (4 / 3) * Math.tan(turnAngle / 4) * Math.max(appliedRadius, 0);
  const start = {
    x: descriptor.anchor.x + descriptor.previousDirection.x * cutDistance,
    y: descriptor.anchor.y + descriptor.previousDirection.y * cutDistance,
  };
  const end = {
    x: descriptor.anchor.x + descriptor.nextDirection.x * cutDistance,
    y: descriptor.anchor.y + descriptor.nextDirection.y * cutDistance,
  };

  return {
    appliedRadius,
    controlIn: {
      x: start.x - descriptor.previousDirection.x * handleLength,
      y: start.y - descriptor.previousDirection.y * handleLength,
    },
    controlOut: {
      x: end.x - descriptor.nextDirection.x * handleLength,
      y: end.y - descriptor.nextDirection.y * handleLength,
    },
    end,
    start,
  };
};

export const setSharpVectorCornerRadius = (
  contours: readonly VectorContourDocument[],
  descriptor: SharpVectorCornerControl,
  cornerRadius: number
): VectorContourDocument[] | null => {
  const nextCornerRadius = clampCornerRadius(cornerRadius);
  const contour = contours?.[descriptor?.contourIndex];

  if (!(contour && descriptor?.kind === "sharp")) {
    return null;
  }

  if (nextCornerRadius <= 0) {
    return [...contours];
  }

  const geometry = getSharpVectorRoundCornerGeometry(
    descriptor,
    nextCornerRadius
  );
  const previousIndex = getPreviousVectorSegmentIndex(
    contour,
    descriptor.segmentIndex
  );
  const nextIndex = getNextVectorSegmentIndex(contour, descriptor.segmentIndex);

  if (!(geometry && previousIndex >= 0 && nextIndex >= 0)) {
    return null;
  }

  const nextSegments = contour.segments.map(cloneSegment);
  const previousSegment = nextSegments[previousIndex];
  const nextSegment = nextSegments[nextIndex];

  if (!(previousSegment && nextSegment)) {
    return null;
  }

  nextSegments[previousIndex] = {
    ...previousSegment,
    handleOut: { x: 0, y: 0 },
  };
  nextSegments[nextIndex] = { ...nextSegment, handleIn: { x: 0, y: 0 } };

  const startSegment: VectorSegmentDocument = {
    handleIn: { x: 0, y: 0 },
    handleOut: getRelativeHandle(geometry.start, geometry.controlIn),
    point: cloneHandle(geometry.start),
    pointType: "corner",
  };
  const endSegment: VectorSegmentDocument = {
    handleIn: getRelativeHandle(geometry.end, geometry.controlOut),
    handleOut: { x: 0, y: 0 },
    point: cloneHandle(geometry.end),
    pointType: "corner",
  };

  nextSegments.splice(descriptor.segmentIndex, 1, startSegment, endSegment);

  return contours.map((currentContour, contourIndex) =>
    contourIndex !== descriptor.contourIndex
      ? currentContour
      : { ...currentContour, segments: nextSegments }
  );
};
