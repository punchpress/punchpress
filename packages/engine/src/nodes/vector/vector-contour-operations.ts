import type {
  VectorContourDocument,
  VectorHandleDocument,
  VectorPointTypeDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import type { Point } from "../../primitives/geometry-types";
import {
  getUniformVectorCornerRadius,
  setVectorPointCornerRadius,
} from "./vector-corner-controls";

const cloneHandle = (handle: VectorHandleDocument): VectorHandleDocument => ({
  x: handle.x,
  y: handle.y,
});

const cloneSegment = (
  segment: VectorSegmentDocument
): VectorSegmentDocument => ({
  ...segment,
  handleIn: cloneHandle(segment.handleIn),
  handleOut: cloneHandle(segment.handleOut),
  point: cloneHandle(segment.point),
});

export const createOpenVectorContour = (
  point: Point
): VectorContourDocument => {
  return {
    closed: false,
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: {
          x: point.x,
          y: point.y,
        },
        pointType: "corner",
      },
    ],
  };
};

export interface AppendVectorContourSegmentInput {
  contourIndex: number;
  handleIn?: VectorHandleDocument;
  handleOut?: VectorHandleDocument;
  point: Point;
  pointType?: VectorPointTypeDocument;
}

export const appendVectorContourSegment = (
  contours: readonly VectorContourDocument[],
  {
    contourIndex,
    handleIn,
    handleOut,
    point,
    pointType,
  }: AppendVectorContourSegmentInput
): VectorContourDocument[] => {
  return contours.map((contour, index) => {
    if (index !== contourIndex) {
      return contour;
    }

    return {
      ...contour,
      segments: [
        ...contour.segments.map(cloneSegment),
        {
          handleIn: cloneHandle(handleIn || { x: 0, y: 0 }),
          handleOut: cloneHandle(handleOut || { x: 0, y: 0 }),
          point: {
            x: point.x,
            y: point.y,
          },
          pointType: pointType || "corner",
        },
      ],
    };
  });
};

export interface ReplaceVectorContourSegmentInput {
  contourIndex?: number;
  handleIn?: VectorHandleDocument;
  handleOut?: VectorHandleDocument;
  point?: Point;
  pointType?: VectorPointTypeDocument;
  segmentIndex?: number;
}

export const replaceVectorContourSegment = (
  contours: readonly VectorContourDocument[],
  {
    contourIndex = undefined,
    handleIn = undefined,
    handleOut = undefined,
    point = undefined,
    pointType = undefined,
    segmentIndex = undefined,
  }: ReplaceVectorContourSegmentInput = {}
): VectorContourDocument[] => {
  return contours.map((contour, index) => {
    if (index !== contourIndex) {
      return contour;
    }

    return {
      ...contour,
      segments: contour.segments.map((segment, currentSegmentIndex) => {
        if (currentSegmentIndex !== segmentIndex) {
          return cloneSegment(segment);
        }

        return {
          ...cloneSegment(segment),
          ...(point ? { point: cloneHandle(point) } : null),
          ...(handleIn ? { handleIn: cloneHandle(handleIn) } : null),
          ...(handleOut ? { handleOut: cloneHandle(handleOut) } : null),
          ...(pointType ? { pointType } : null),
        };
      }),
    };
  });
};

export const closeVectorContour = (
  contours: readonly VectorContourDocument[],
  contourIndex: number
): VectorContourDocument[] => {
  const inheritedCornerRadius = getUniformVectorCornerRadius(contours);
  const closedContours = contours.map((contour, index) => {
    if (index !== contourIndex) {
      return contour;
    }

    return {
      ...contour,
      closed: true,
      segments: contour.segments.map(cloneSegment),
    };
  });

  if (typeof inheritedCornerRadius !== "number") {
    return closedContours;
  }

  const contour = closedContours[contourIndex];

  if (!contour) {
    return closedContours;
  }

  let nextContours = closedContours;

  for (const point of [
    {
      contourIndex,
      segmentIndex: contour.segments.length - 1,
    },
    {
      contourIndex,
      segmentIndex: 0,
    },
  ]) {
    if (
      nextContours[point.contourIndex]?.segments[point.segmentIndex]
        ?.pointType !== "corner"
    ) {
      continue;
    }

    nextContours =
      setVectorPointCornerRadius(nextContours, point, inheritedCornerRadius) ||
      nextContours;
  }

  return nextContours;
};

export const reverseVectorContour = (
  contours: readonly VectorContourDocument[],
  contourIndex: number
): VectorContourDocument[] => {
  return contours.map((contour, index) => {
    if (index !== contourIndex) {
      return contour;
    }

    return {
      ...contour,
      segments: [...contour.segments].reverse().map((segment) => {
        return {
          ...cloneSegment(segment),
          handleIn: cloneHandle(segment.handleOut),
          handleOut: cloneHandle(segment.handleIn),
        };
      }),
    };
  });
};
