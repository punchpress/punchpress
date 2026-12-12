import type { VectorContourDocument } from "@punchpress/punch-schema";
import type {
  VectorEndpointDragTarget,
  VectorPathPoint,
  VectorPoint2D,
} from "./types";

export interface VectorEndpointSnapTarget {
  contourIndex: number;
  point: VectorPoint2D;
  segmentIndex: number;
}

const clonePoint = (point: VectorPoint2D): VectorPoint2D => {
  return {
    x: point.x,
    y: point.y,
  };
};

export const getVectorEndpointCloseTarget = (
  contours: readonly VectorContourDocument[],
  { contourIndex, segmentIndex }: VectorPathPoint
): VectorEndpointSnapTarget | null => {
  const contour = contours[contourIndex];

  if (!(contour && !contour.closed && contour.segments.length > 1)) {
    return null;
  }

  if (segmentIndex === 0) {
    const targetSegmentIndex = contour.segments.length - 1;
    const targetSegment = contour.segments[targetSegmentIndex];

    if (!targetSegment) {
      return null;
    }

    return {
      contourIndex,
      point: clonePoint(targetSegment.point),
      segmentIndex: targetSegmentIndex,
    };
  }

  if (segmentIndex === contour.segments.length - 1) {
    const targetSegment = contour.segments[0];

    if (!targetSegment) {
      return null;
    }

    return {
      contourIndex,
      point: clonePoint(targetSegment.point),
      segmentIndex: 0,
    };
  }

  return null;
};

export const getVectorEndpointSnapTargets = (
  contours: readonly VectorContourDocument[],
  { contourIndex, segmentIndex }: VectorPathPoint
): VectorEndpointSnapTarget[] => {
  const sourceContour = contours[contourIndex];

  if (!(
    sourceContour &&
    !sourceContour.closed &&
    sourceContour.segments.length > 1
  )) {
    return [];
  }

  const isSourceEndpoint =
    segmentIndex === 0 || segmentIndex === sourceContour.segments.length - 1;

  if (!isSourceEndpoint) {
    return [];
  }

  return contours.flatMap((contour, currentContourIndex) => {
    if (!(contour && !contour.closed && contour.segments.length > 0)) {
      return [];
    }

    if (currentContourIndex === contourIndex) {
      const closeTarget = getVectorEndpointCloseTarget(contours, {
        contourIndex,
        segmentIndex,
      });

      return closeTarget ? [closeTarget] : [];
    }

    const targets: VectorEndpointSnapTarget[] = [];
    const leadingTarget = contour.segments[0];
    const trailingTarget = contour.segments.at(-1);

    if (leadingTarget) {
      targets.push({
        contourIndex: currentContourIndex,
        point: clonePoint(leadingTarget.point),
        segmentIndex: 0,
      });
    }

    if (trailingTarget) {
      targets.push({
        contourIndex: currentContourIndex,
        point: clonePoint(trailingTarget.point),
        segmentIndex: contour.segments.length - 1,
      });
    }

    return targets;
  });
};

export const shouldSnapVectorEndpointClose = (
  targetPoint: VectorPoint2D,
  draggedPoint: VectorPoint2D,
  snapDistancePx: number
) => {
  return (
    Math.hypot(
      targetPoint.x - draggedPoint.x,
      targetPoint.y - draggedPoint.y
    ) <= snapDistancePx
  );
};

export const resolveVectorEndpointDragTarget = (
  contours: readonly VectorContourDocument[],
  sourcePoint: VectorPathPoint,
  draggedCanvasPoint: VectorPoint2D,
  {
    projectPoint,
    snapDistancePx,
  }: {
    projectPoint: (point: VectorPoint2D) => VectorPoint2D;
    snapDistancePx: number;
  }
): VectorEndpointDragTarget | null => {
  const endpointSnapTargets = getVectorEndpointSnapTargets(
    contours,
    sourcePoint
  );

  if (endpointSnapTargets.length === 0) {
    return null;
  }

  let nextTarget: VectorEndpointDragTarget | null = null;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (const endpointSnapTarget of endpointSnapTargets) {
    const projectedTargetPoint = projectPoint(endpointSnapTarget.point);
    const candidateDistance = Math.hypot(
      projectedTargetPoint.x - draggedCanvasPoint.x,
      projectedTargetPoint.y - draggedCanvasPoint.y
    );

    if (
      !shouldSnapVectorEndpointClose(
        projectedTargetPoint,
        draggedCanvasPoint,
        snapDistancePx
      ) ||
      candidateDistance >= closestDistance
    ) {
      continue;
    }

    closestDistance = candidateDistance;
    nextTarget = {
      ...endpointSnapTarget,
      behavior:
        endpointSnapTarget.contourIndex === sourcePoint.contourIndex
          ? "close-contour"
          : "snap-endpoint",
    };
  }

  return nextTarget;
};

export const getVectorDraggedEndpointPreviewPoint = (
  contours: readonly VectorContourDocument[],
  { contourIndex, segmentIndex }: VectorPathPoint,
  draggedPoint: VectorPoint2D,
  endpointCloseTarget: VectorEndpointSnapTarget | null
): VectorPoint2D => {
  const currentPoint = contours[contourIndex]?.segments[segmentIndex]?.point;

  if (!currentPoint) {
    return draggedPoint;
  }

  if (!endpointCloseTarget) {
    return draggedPoint;
  }

  return {
    x: endpointCloseTarget.point.x,
    y: endpointCloseTarget.point.y,
  };
};
