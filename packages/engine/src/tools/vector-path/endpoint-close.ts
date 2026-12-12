import type {
  VectorContourDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import type {
  VectorEndpointDragTarget,
  VectorPathPoint,
  VectorPoint2D,
} from "./types";

export interface FinalizeVectorEndpointDragResult {
  contours: VectorContourDocument[];
  primaryPoint: VectorPathPoint | null;
  selectedPoints: VectorPathPoint[];
}

const cloneHandle = (handle: VectorPoint2D): VectorPoint2D => {
  return {
    x: handle.x,
    y: handle.y,
  };
};

const cloneSegment = (
  segment: VectorSegmentDocument
): VectorSegmentDocument => {
  return {
    ...segment,
    handleIn: cloneHandle(segment.handleIn),
    handleOut: cloneHandle(segment.handleOut),
    point: cloneHandle(segment.point),
  };
};

export const closeVectorContourByDraggingEndpoint = (
  contours: VectorContourDocument[],
  {
    contourIndex,
    draggedSegmentIndex,
    targetSegmentIndex,
  }: {
    contourIndex: number;
    draggedSegmentIndex: number;
    targetSegmentIndex: number;
  }
) => {
  const contour = contours[contourIndex];

  if (!(contour && !contour.closed && contour.segments.length > 1)) {
    return {
      contours,
      selectedPoint: null,
    };
  }

  const draggedSegment = contour.segments[draggedSegmentIndex];
  const targetSegment = contour.segments[targetSegmentIndex];

  if (!(draggedSegment && targetSegment)) {
    return {
      contours,
      selectedPoint: null,
    };
  }

  const nextSegments = contour.segments
    .map((segment, currentSegmentIndex): VectorSegmentDocument => {
      if (currentSegmentIndex !== targetSegmentIndex) {
        return cloneSegment(segment);
      }

      if (targetSegmentIndex === 0) {
        return {
          ...cloneSegment(segment),
          handleIn: cloneHandle(draggedSegment.handleIn),
          pointType: "corner",
        };
      }

      return {
        ...cloneSegment(segment),
        handleOut: cloneHandle(draggedSegment.handleOut),
        pointType: "corner",
      };
    })
    .filter((_segment, currentSegmentIndex) => {
      return currentSegmentIndex !== draggedSegmentIndex;
    });

  const nextTargetSegmentIndex =
    draggedSegmentIndex > targetSegmentIndex
      ? targetSegmentIndex
      : targetSegmentIndex - 1;

  return {
    contours: contours.map((currentContour, currentContourIndex) => {
      if (currentContourIndex !== contourIndex) {
        return currentContour;
      }

      return {
        ...currentContour,
        closed: true,
        segments: nextSegments,
      };
    }),
    selectedPoint: {
      contourIndex,
      segmentIndex: nextTargetSegmentIndex,
    },
  };
};

export const finalizeVectorEndpointDrag = (
  contours: VectorContourDocument[],
  sourcePoint: VectorPathPoint,
  target: VectorEndpointDragTarget | null
): FinalizeVectorEndpointDragResult | null => {
  if (!target) {
    return null;
  }

  if (target.behavior === "close-contour") {
    const closeResult = closeVectorContourByDraggingEndpoint(contours, {
      contourIndex: sourcePoint.contourIndex,
      draggedSegmentIndex: sourcePoint.segmentIndex,
      targetSegmentIndex: target.segmentIndex,
    });

    return {
      contours: closeResult.contours,
      primaryPoint: closeResult.selectedPoint,
      selectedPoints: closeResult.selectedPoint
        ? [closeResult.selectedPoint]
        : [],
    };
  }

  return {
    contours,
    primaryPoint: null,
    selectedPoints: [
      {
        contourIndex: sourcePoint.contourIndex,
        segmentIndex: sourcePoint.segmentIndex,
      },
      {
        contourIndex: target.contourIndex,
        segmentIndex: target.segmentIndex,
      },
    ],
  };
};
