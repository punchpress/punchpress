import type {
  VectorContourDocument,
  VectorHandleDocument,
  VectorPointTypeDocument,
} from "@punchpress/punch-schema";
import {
  cloneSegment,
  constrainHandleAngle,
  getDefaultSmoothHandleLength,
  getDragHandleRole,
  getHandleLength,
  getSmoothAxis,
  HANDLE_EPSILON,
  invertHandle,
  isZeroHandle,
  scaleHandle,
} from "./point-handle-math";

const mapTargetSegment = (
  contours: VectorContourDocument[],
  target: {
    contourIndex: number;
    segmentIndex: number;
  },
  mapper: (
    segment: VectorContourDocument["segments"][number],
    contour: VectorContourDocument
  ) => VectorContourDocument["segments"][number]
) => {
  return contours.map((contour, contourIndex) => {
    if (contourIndex !== target.contourIndex) {
      return contour;
    }

    return {
      ...contour,
      segments: contour.segments.map((segment, segmentIndex) => {
        if (segmentIndex !== target.segmentIndex) {
          return segment;
        }

        return mapper(segment, contour);
      }),
    };
  });
};

export const setVectorPointType = (
  contours: VectorContourDocument[],
  target: {
    contourIndex: number;
    pointType: VectorPointTypeDocument;
    segmentIndex: number;
  }
) => {
  return mapTargetSegment(contours, target, (segment, contour) => {
    if (target.pointType === "corner") {
      return {
        ...segment,
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        pointType: "corner",
      };
    }

    const axis = getSmoothAxis(contour, target.segmentIndex);
    const handleOutLength = isZeroHandle(segment.handleOut)
      ? getDefaultSmoothHandleLength(contour, target.segmentIndex)
      : getHandleLength(segment.handleOut);
    const handleInLength = isZeroHandle(segment.handleIn)
      ? handleOutLength
      : getHandleLength(segment.handleIn);

    return {
      ...segment,
      handleIn: scaleHandle(invertHandle(axis), handleInLength),
      handleOut: scaleHandle(axis, handleOutLength),
      pointType: "smooth",
    };
  });
};

export const setVectorPointHandlesFromAnchorDrag = (
  contours: VectorContourDocument[],
  target: {
    constrainAngle?: boolean;
    contourIndex: number;
    segmentIndex: number;
    value: VectorHandleDocument;
  }
) => {
  return mapTargetSegment(contours, target, (segment) => {
    const nextHandle = target.constrainAngle
      ? constrainHandleAngle(target.value)
      : target.value;
    const dragHandleRole = getDragHandleRole(
      contours[target.contourIndex],
      target.segmentIndex,
      nextHandle
    );

    if (isZeroHandle(nextHandle)) {
      return {
        ...segment,
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        pointType: "corner",
      };
    }

    return {
      ...segment,
      handleIn:
        dragHandleRole === "handleIn" ? nextHandle : invertHandle(nextHandle),
      handleOut:
        dragHandleRole === "handleOut" ? nextHandle : invertHandle(nextHandle),
      pointType: "smooth",
    };
  });
};

export const updateVectorPointHandle = (
  contours: VectorContourDocument[],
  target: {
    constrainAngle?: boolean;
    contourIndex: number;
    handleRole: "handleIn" | "handleOut";
    preserveSmoothCoupling?: boolean;
    segmentIndex: number;
    value: VectorHandleDocument;
  }
) => {
  return mapTargetSegment(contours, target, (segment, contour) => {
    const nextValue = target.constrainAngle
      ? constrainHandleAngle(target.value)
      : target.value;
    const nextSegment = {
      ...segment,
      [target.handleRole]: nextValue,
    };

    if (segment.pointType !== "smooth") {
      return nextSegment;
    }

    if (target.preserveSmoothCoupling === false) {
      return {
        ...nextSegment,
        pointType: "corner",
      };
    }

    const oppositeRole =
      target.handleRole === "handleOut" ? "handleIn" : "handleOut";
    const oppositeLength = getHandleLength(segment[oppositeRole]);

    if (oppositeLength <= HANDLE_EPSILON || isZeroHandle(nextValue)) {
      return nextSegment;
    }

    const axis = getSmoothAxis(contour, target.segmentIndex, nextValue);

    return {
      ...nextSegment,
      [oppositeRole]: scaleHandle(invertHandle(axis), oppositeLength),
    };
  });
};

export const deleteVectorPoint = (
  contours: VectorContourDocument[],
  target: {
    contourIndex: number;
    segmentIndex: number;
  }
) => {
  const contour = contours[target.contourIndex];

  if (!contour?.segments[target.segmentIndex]) {
    return {
      contours,
      selectedPoint: null,
    };
  }

  const nextSegments = contour.segments
    .filter((_, segmentIndex) => {
      return segmentIndex !== target.segmentIndex;
    })
    .map(cloneSegment);
  const nextContours = contours.flatMap((currentContour, contourIndex) => {
    if (contourIndex !== target.contourIndex) {
      return [currentContour];
    }

    if (
      nextSegments.length === 0 ||
      (currentContour.closed && nextSegments.length < 3) ||
      (!currentContour.closed && nextSegments.length < 2)
    ) {
      return [];
    }

    return [
      {
        ...currentContour,
        segments: nextSegments,
      },
    ];
  });

  return {
    contours: nextContours,
    selectedPoint:
      nextSegments.length > 0
        ? {
            contourIndex: target.contourIndex,
            segmentIndex: Math.min(
              target.segmentIndex,
              nextSegments.length - 1
            ),
          }
        : null,
  };
};
