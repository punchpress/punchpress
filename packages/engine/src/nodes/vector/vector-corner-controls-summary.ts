import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { PathEditingPointRef } from "../node-capabilities-types";
import {
  areCornerRadiiEquivalent,
  clampCornerRadius,
  normalizeCornerRadius,
} from "../primitives/corner-radius";
import { getVectorPointCornerDescriptor } from "./vector-corner-controls-query";
import type { VectorCornerControl } from "./vector-types";

type ContoursInput = readonly VectorContourDocument[] | null | undefined;
type PointsInput = readonly PathEditingPointRef[] | null | undefined;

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

export const getVectorCornerRadiusSummary = (
  contours: ContoursInput,
  points: PointsInput = null
) => {
  const eligiblePoints = getEligibleVectorCornerPoints(contours, points);

  if (eligiblePoints.length === 0) {
    return null;
  }

  const controls = eligiblePoints
    .map((point) => getVectorPointCornerDescriptor(contours, point))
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
