import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { PathEditingPointRef } from "../node-capabilities-types";
import { clampCornerRadius } from "../primitives/corner-radius";
import { getVectorPointCornerDescriptor } from "./vector-corner-controls-query";
import {
  clampNumber,
  cloneHandle,
  cloneSegment,
  getCornerCutDistanceForRadius,
  getRoundCornerHandleLength,
  getUnitVector,
} from "./vector-corner-controls-shared";
import { setSharpVectorCornerRadius } from "./vector-corner-controls-sharp";
import type {
  DetectedVectorCornerControl,
  VectorCornerControl,
} from "./vector-types";

const setDetectedVectorRoundCornerRadius = (
  contours: readonly VectorContourDocument[],
  descriptor: DetectedVectorCornerControl,
  cornerRadius: number,
  options: { clampToDescriptorMax?: boolean } = {}
): VectorContourDocument[] | null => {
  const nextCornerRadius = clampCornerRadius(cornerRadius);
  const contour = contours?.[descriptor?.contourIndex];

  if (!(contour && descriptor?.kind === "detected")) {
    return null;
  }

  const requestedCutDistance = getCornerCutDistanceForRadius(
    descriptor,
    nextCornerRadius
  );
  const maxCutDistance =
    descriptor.maxRadius / Math.tan(descriptor.cornerAngle / 2);
  const nextCutDistance =
    options.clampToDescriptorMax === false
      ? Math.max(0, requestedCutDistance)
      : clampNumber(requestedCutDistance, 0, maxCutDistance);
  const startTowardCorner = getUnitVector({
    x:
      descriptor.virtualCorner.x -
      contour.segments[descriptor.startIndex].point.x,
    y:
      descriptor.virtualCorner.y -
      contour.segments[descriptor.startIndex].point.y,
  });
  const endTowardCorner = getUnitVector({
    x:
      descriptor.virtualCorner.x -
      contour.segments[descriptor.endIndex].point.x,
    y:
      descriptor.virtualCorner.y -
      contour.segments[descriptor.endIndex].point.y,
  });

  if (!(startTowardCorner && endTowardCorner)) {
    return null;
  }

  const nextSegments = contour.segments.map(cloneSegment);

  if (nextCornerRadius <= 0) {
    const keepStart = descriptor.selectedSegmentIndex !== descriptor.endIndex;
    const keepIndex = keepStart ? descriptor.startIndex : descriptor.endIndex;
    const removeIndex = keepStart ? descriptor.endIndex : descriptor.startIndex;

    nextSegments[keepIndex] = {
      ...nextSegments[keepIndex],
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: cloneHandle(descriptor.virtualCorner),
      pointType: "corner",
    };
    nextSegments.splice(removeIndex, 1);

    return contours.map((currentContour, contourIndex) =>
      contourIndex !== descriptor.contourIndex
        ? currentContour
        : { ...currentContour, segments: nextSegments }
    );
  }

  const handleLength = getRoundCornerHandleLength(
    descriptor.cornerAngle,
    nextCornerRadius
  );
  const nextStartPoint = {
    x: descriptor.virtualCorner.x - startTowardCorner.x * nextCutDistance,
    y: descriptor.virtualCorner.y - startTowardCorner.y * nextCutDistance,
  };
  const nextEndPoint = {
    x: descriptor.virtualCorner.x - endTowardCorner.x * nextCutDistance,
    y: descriptor.virtualCorner.y - endTowardCorner.y * nextCutDistance,
  };

  nextSegments[descriptor.startIndex] = {
    ...nextSegments[descriptor.startIndex],
    handleIn: { x: 0, y: 0 },
    handleOut: {
      x: startTowardCorner.x * handleLength,
      y: startTowardCorner.y * handleLength,
    },
    point: nextStartPoint,
    pointType: "corner",
  };
  nextSegments[descriptor.endIndex] = {
    ...nextSegments[descriptor.endIndex],
    handleIn: {
      x: endTowardCorner.x * handleLength,
      y: endTowardCorner.y * handleLength,
    },
    handleOut: { x: 0, y: 0 },
    point: nextEndPoint,
    pointType: "corner",
  };

  return contours.map((currentContour, contourIndex) =>
    contourIndex !== descriptor.contourIndex
      ? currentContour
      : { ...currentContour, segments: nextSegments }
  );
};

export const setVectorPointCornerRadius = (
  contours: readonly VectorContourDocument[] | null | undefined,
  point: PathEditingPointRef | null | undefined,
  cornerRadius: number
): VectorContourDocument[] | null => {
  const nextCornerRadius = clampCornerRadius(cornerRadius);
  const descriptor = getVectorPointCornerDescriptor(contours, point);

  if (!(contours && point && descriptor)) {
    return null;
  }

  if (descriptor.kind === "detected") {
    return setDetectedVectorRoundCornerRadius(
      contours,
      descriptor,
      nextCornerRadius
    );
  }

  return setSharpVectorCornerRadius(contours, descriptor, nextCornerRadius);
};

const sortVectorCornerControls = (controls: readonly VectorCornerControl[]) =>
  [...controls].sort((a, b) => {
    if (a.contourIndex !== b.contourIndex) {
      return b.contourIndex - a.contourIndex;
    }

    return (
      (b.kind === "detected" ? b.startIndex : b.segmentIndex) -
      (a.kind === "detected" ? a.startIndex : a.segmentIndex)
    );
  });

export const applyVectorCornerRadiusToControls = (
  contours: readonly VectorContourDocument[],
  controls: readonly VectorCornerControl[],
  cornerRadius: number
): VectorContourDocument[] => {
  let nextContours: VectorContourDocument[] = [...contours];
  const normalizedCornerRadius = clampCornerRadius(cornerRadius);

  for (const control of sortVectorCornerControls(controls)) {
    const updatedContours =
      control.kind === "detected"
        ? setDetectedVectorRoundCornerRadius(
            nextContours,
            control,
            normalizedCornerRadius,
            { clampToDescriptorMax: false }
          )
        : setSharpVectorCornerRadius(
            nextContours,
            control,
            normalizedCornerRadius
          );

    if (updatedContours) {
      nextContours = updatedContours;
    }
  }

  return nextContours;
};
