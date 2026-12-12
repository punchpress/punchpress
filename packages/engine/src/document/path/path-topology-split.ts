import type {
  VectorContourDocument,
  VectorHandleDocument,
} from "@punchpress/punch-schema";

export interface PathPoint {
  contourIndex: number;
  segmentIndex: number;
}

const getZeroHandle = (): VectorHandleDocument => {
  return { x: 0, y: 0 };
};

export const cloneHandle = (
  handle: VectorHandleDocument
): VectorHandleDocument => {
  return {
    x: handle.x,
    y: handle.y,
  };
};

export const cloneSegment = (
  segment: VectorContourDocument["segments"][number]
) => {
  return {
    ...segment,
    handleIn: cloneHandle(segment.handleIn),
    handleOut: cloneHandle(segment.handleOut),
    point: cloneHandle(segment.point),
  };
};

export const cloneContour = (
  contour: VectorContourDocument
): VectorContourDocument => {
  return {
    ...contour,
    segments: contour.segments.map(cloneSegment),
  };
};

export const getSplitResult = (
  contours: VectorContourDocument[],
  point: PathPoint
) => {
  const contour = contours[point.contourIndex];
  const segment = contour?.segments[point.segmentIndex];

  if (!(contour && segment)) {
    return null;
  }

  if (contour.closed) {
    const startSegment = {
      ...cloneSegment(segment),
      handleIn: getZeroHandle(),
    };
    const endSegment = {
      ...cloneSegment(segment),
      handleOut: getZeroHandle(),
    };
    const middleSegments = [
      ...contour.segments.slice(point.segmentIndex + 1),
      ...contour.segments.slice(0, point.segmentIndex),
    ].map(cloneSegment);
    const nextContour = {
      ...cloneContour(contour),
      closed: false,
      segments: [startSegment, ...middleSegments, endSegment],
    };

    return {
      contours: contours.map((currentContour, contourIndex) => {
        return contourIndex === point.contourIndex
          ? nextContour
          : currentContour;
      }),
      primaryPoint: {
        contourIndex: point.contourIndex,
        segmentIndex: 0,
      },
      selectedPoints: [
        {
          contourIndex: point.contourIndex,
          segmentIndex: 0,
        },
      ],
    };
  }

  if (
    point.segmentIndex <= 0 ||
    point.segmentIndex >= contour.segments.length - 1
  ) {
    return null;
  }

  const leftSegments = contour.segments
    .slice(0, point.segmentIndex + 1)
    .map(cloneSegment);
  const rightSegments = contour.segments
    .slice(point.segmentIndex)
    .map(cloneSegment);

  const leftEnd = leftSegments.at(-1);
  if (leftEnd) {
    leftSegments[leftSegments.length - 1] = {
      ...leftEnd,
      handleOut: getZeroHandle(),
    };
  }
  rightSegments[0] = {
    ...rightSegments[0],
    handleIn: getZeroHandle(),
  };

  return {
    contours: [
      ...contours.slice(0, point.contourIndex),
      {
        ...cloneContour(contour),
        closed: false,
        segments: leftSegments,
      },
      {
        ...cloneContour(contour),
        closed: false,
        segments: rightSegments,
      },
      ...contours.slice(point.contourIndex + 1),
    ],
    primaryPoint: {
      contourIndex: point.contourIndex + 1,
      segmentIndex: 0,
    },
    selectedPoints: [
      {
        contourIndex: point.contourIndex + 1,
        segmentIndex: 0,
      },
    ],
  };
};

const getClosableContourIndex = (
  contours: VectorContourDocument[],
  point: PathPoint | null
) => {
  if (point) {
    const contour = contours[point.contourIndex];

    return contour && !contour.closed && contour.segments.length > 1
      ? point.contourIndex
      : -1;
  }

  const openContourIndexes = contours
    .map((contour, index) => ({ contour, index }))
    .filter(({ contour }) => {
      return !contour.closed && contour.segments.length > 1;
    })
    .map(({ index }) => index);

  return openContourIndexes.length === 1 ? openContourIndexes[0] : -1;
};

export const getCloseResult = (
  contours: VectorContourDocument[],
  point: PathPoint | null
) => {
  const contourIndex = getClosableContourIndex(contours, point);
  const contour = contours[contourIndex];

  if (!contour) {
    return null;
  }

  return {
    contours: contours.map((currentContour, currentContourIndex) => {
      return currentContourIndex === contourIndex
        ? {
            ...cloneContour(currentContour),
            closed: true,
          }
        : currentContour;
    }),
    primaryPoint: {
      contourIndex,
      segmentIndex: 0,
    },
    selectedPoints: [
      {
        contourIndex,
        segmentIndex: 0,
      },
    ],
  };
};
