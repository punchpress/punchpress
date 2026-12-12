import type { VectorContourDocument } from "@punchpress/punch-schema";
import {
  clampCornerRadius,
  normalizeCornerRadius,
} from "../../primitives/corner-radius";
import type { PathEditingPointRef } from "../node-capabilities-types";
import { applyVectorCornerRadiusToControls } from "./vector-corner-controls-mutation";
import {
  getEligibleVectorCornerPoints,
  getRoundableVectorPoints,
  getVectorPointCornerDescriptor,
  getVectorSegmentCornerControl,
} from "./vector-corner-controls-query";
import {
  getCornerCutDistance,
  getPointDistance,
  getVectorCornerKey,
} from "./vector-corner-controls-shared";
import type {
  DetectedVectorCornerControl,
  LogicalCornerVertex,
  VectorCornerControl,
} from "./vector-types";

type ContoursInput = readonly VectorContourDocument[] | null | undefined;
type PointsInput = readonly PathEditingPointRef[] | null | undefined;

const getContourLogicalCornerVertices = (
  contours: ContoursInput,
  contourIndex: number,
  selectedKeys: ReadonlySet<string>
): LogicalCornerVertex[] => {
  const contour = contours?.[contourIndex];

  if (!contour) {
    return [];
  }

  const detectedByStartIndex = new Map<number, DetectedVectorCornerControl>();
  const detectedEndIndices = new Set<number>();

  contour.segments.forEach((_, segmentIndex) => {
    const control = getVectorPointCornerDescriptor(contours, {
      contourIndex,
      segmentIndex,
    });

    if (control?.kind !== "detected" || control.startIndex !== segmentIndex) {
      return;
    }

    detectedByStartIndex.set(segmentIndex, control);
    detectedEndIndices.add(control.endIndex);
  });

  return contour.segments.flatMap<LogicalCornerVertex>(
    (segment, segmentIndex) => {
      const detectedControl = detectedByStartIndex.get(segmentIndex);

      if (detectedControl) {
        return [
          {
            anchor: detectedControl.anchor,
            control: detectedControl,
            currentCutDistance: getCornerCutDistance(detectedControl),
            selected: selectedKeys.has(detectedControl.key),
          },
        ];
      }

      if (detectedEndIndices.has(segmentIndex)) {
        return [];
      }

      const sharpControl = getVectorSegmentCornerControl(contour, segmentIndex);
      const control: VectorCornerControl | null = sharpControl
        ? {
            ...sharpControl,
            contourIndex,
            key: getVectorCornerKey(contourIndex, segmentIndex),
          }
        : null;

      return [
        {
          anchor: segment.point,
          control,
          currentCutDistance: getCornerCutDistance(control),
          selected: control ? selectedKeys.has(control.key) : false,
        },
      ];
    }
  );
};

const getSelectedVectorCornerKeys = (
  contours: ContoursInput,
  points: PointsInput = null
) =>
  new Set(
    getEligibleVectorCornerPoints(contours, points)
      .map((point) => getVectorPointCornerDescriptor(contours, point)?.key)
      .filter((key): key is string => Boolean(key))
  );

const getLogicalCornerEdgeMax = (
  startVertex: LogicalCornerVertex | undefined,
  endVertex: LogicalCornerVertex | undefined
) => {
  if (
    !(startVertex && endVertex) ||
    Number(startVertex.selected) + Number(endVertex.selected) === 0
  ) {
    return null;
  }

  const edgeLength = getPointDistance(startVertex.anchor, endVertex.anchor);
  const fixedCutDistance =
    (startVertex.selected ? 0 : startVertex.currentCutDistance) +
    (endVertex.selected ? 0 : endVertex.currentCutDistance);
  const variableCutScale =
    (startVertex.selected && startVertex.control
      ? 1 / Math.tan(startVertex.control.cornerAngle / 2)
      : 0) +
    (endVertex.selected && endVertex.control
      ? 1 / Math.tan(endVertex.control.cornerAngle / 2)
      : 0);

  return variableCutScale <= 0
    ? null
    : Math.max(0, (edgeLength - fixedCutDistance) / variableCutScale);
};

const getSharedVectorCornerRadiusMaxForContour = (
  logicalVertices: readonly LogicalCornerVertex[],
  isClosed: boolean
) => {
  if (logicalVertices.length < 2) {
    return Number.POSITIVE_INFINITY;
  }

  const edgeCount = isClosed
    ? logicalVertices.length
    : logicalVertices.length - 1;
  let contourMax = Number.POSITIVE_INFINITY;

  for (let edgeIndex = 0; edgeIndex < edgeCount; edgeIndex += 1) {
    const edgeMax = getLogicalCornerEdgeMax(
      logicalVertices[edgeIndex],
      logicalVertices[(edgeIndex + 1) % logicalVertices.length]
    );
    if (edgeMax !== null) {
      contourMax = Math.min(contourMax, edgeMax);
    }
  }

  return contourMax;
};

const getSharedVectorCornerRadiusMax = (
  contours: ContoursInput,
  points: PointsInput = null
) => {
  const selectedKeys = contours?.length
    ? getSelectedVectorCornerKeys(contours, points)
    : null;
  if (!(contours && selectedKeys && selectedKeys.size > 0)) {
    return 0;
  }

  let sharedMax = Number.POSITIVE_INFINITY;

  contours.forEach((contour, contourIndex) => {
    sharedMax = Math.min(
      sharedMax,
      getSharedVectorCornerRadiusMaxForContour(
        getContourLogicalCornerVertices(contours, contourIndex, selectedKeys),
        contour.closed
      )
    );
  });

  return Number.isFinite(sharedMax) ? normalizeCornerRadius(sharedMax) : 0;
};

const getRoundableVectorCornerCount = (contours: ContoursInput) =>
  getRoundableVectorPoints(contours).length;

const getStableAppliedVectorCornerRadius = (
  contours: readonly VectorContourDocument[],
  controls: readonly VectorCornerControl[],
  requestedCornerRadius: number
) => {
  const nextCornerRadius = clampCornerRadius(requestedCornerRadius);
  const initialRoundableCornerCount = getRoundableVectorCornerCount(contours);
  const maxRequestedCornerRadius = Math.min(
    nextCornerRadius,
    controls.reduce(
      (currentMax, control) => Math.max(currentMax, control.maxRadius),
      0
    )
  );
  if (nextCornerRadius <= 0 || maxRequestedCornerRadius <= 0) {
    return 0;
  }

  const hasStableCornerCount = (candidateContours: ContoursInput) =>
    Boolean(
      candidateContours &&
      getRoundableVectorCornerCount(candidateContours) ===
        initialRoundableCornerCount
    );

  if (
    hasStableCornerCount(
      applyVectorCornerRadiusToControls(
        contours,
        controls,
        maxRequestedCornerRadius
      )
    )
  ) {
    return normalizeCornerRadius(maxRequestedCornerRadius);
  }

  let low = 0;
  let high = maxRequestedCornerRadius;
  let best = 0;

  for (let iteration = 0; iteration < 24; iteration += 1) {
    const mid = (low + high) / 2;
    if (
      hasStableCornerCount(
        applyVectorCornerRadiusToControls(contours, controls, mid)
      )
    ) {
      best = mid;
      low = mid;
      continue;
    }
    high = mid;
  }

  return normalizeCornerRadius(best);
};

export const getStableVectorCornerRadiusMax = (
  contours: ContoursInput,
  points: PointsInput = null
) => {
  const eligibleControls = getEligibleVectorCornerPoints(contours, points)
    .map((point) => getVectorPointCornerDescriptor(contours, point))
    .filter((control): control is VectorCornerControl => control !== null);
  if (!(contours && eligibleControls.length > 0)) {
    return 0;
  }

  return normalizeCornerRadius(
    getStableAppliedVectorCornerRadius(
      contours,
      eligibleControls,
      getSharedVectorCornerRadiusMax(contours, points)
    )
  );
};

export const setAllVectorPointCornerRadii = (
  contours: ContoursInput,
  cornerRadius: number,
  points: PointsInput = null
): VectorContourDocument[] | null => {
  const nextCornerRadius = clampCornerRadius(cornerRadius);
  const eligibleControls = getEligibleVectorCornerPoints(contours, points)
    .map((point) => getVectorPointCornerDescriptor(contours, point))
    .filter((control): control is VectorCornerControl => control !== null);
  if (!(contours && eligibleControls.length > 0)) {
    return null;
  }

  const appliedCornerRadius =
    nextCornerRadius <= 0
      ? 0
      : normalizeCornerRadius(
          getStableAppliedVectorCornerRadius(
            contours,
            eligibleControls,
            Math.min(
              nextCornerRadius,
              getSharedVectorCornerRadiusMax(contours, points)
            )
          )
        );

  return applyVectorCornerRadiusToControls(
    contours,
    eligibleControls,
    appliedCornerRadius
  );
};
