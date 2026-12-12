import type {
  VectorContourDocument,
  VectorHandleDocument,
  VectorPointTypeDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import {
  cloneContour,
  cloneHandle,
  cloneSegment,
  type PathPoint,
} from "./path-topology-split";

const JOIN_POINT_EPSILON = 0.01;

const isSamePoint = (left: PathPoint, right: PathPoint) => {
  return (
    left.contourIndex === right.contourIndex &&
    left.segmentIndex === right.segmentIndex
  );
};

const arePointsCoincident = (
  left: VectorHandleDocument,
  right: VectorHandleDocument
) => {
  return Math.hypot(left.x - right.x, left.y - right.y) <= JOIN_POINT_EPSILON;
};

const getJoinedPointType = (
  incoming: VectorSegmentDocument,
  outgoing: VectorSegmentDocument
): VectorPointTypeDocument => {
  const handleIn = incoming.handleIn;
  const handleOut = outgoing.handleOut;
  const inLength = Math.hypot(handleIn.x, handleIn.y);
  const outLength = Math.hypot(handleOut.x, handleOut.y);

  if (
    incoming.pointType !== "smooth" ||
    outgoing.pointType !== "smooth" ||
    inLength <= JOIN_POINT_EPSILON ||
    outLength <= JOIN_POINT_EPSILON
  ) {
    return "corner";
  }

  const cross = handleIn.x * handleOut.y - handleIn.y * handleOut.x;
  const dot = handleIn.x * handleOut.x + handleIn.y * handleOut.y;

  return Math.abs(cross) <= inLength * outLength * 1e-6 && dot < 0
    ? "smooth"
    : "corner";
};

const isEndpoint = (contour: VectorContourDocument, segmentIndex: number) => {
  if (contour.closed) {
    return false;
  }

  return segmentIndex === 0 || segmentIndex === contour.segments.length - 1;
};

const reverseContour = (
  contour: VectorContourDocument
): VectorContourDocument => {
  return {
    ...cloneContour(contour),
    segments: [...contour.segments].reverse().map((segment) => {
      return {
        ...cloneSegment(segment),
        handleIn: cloneHandle(segment.handleOut),
        handleOut: cloneHandle(segment.handleIn),
      };
    }),
  };
};

const getSameContourJoinResult = (
  contours: VectorContourDocument[],
  contourIndex: number,
  firstPoint: PathPoint,
  secondPoint: PathPoint,
  contour: VectorContourDocument
) => {
  if (
    contour.closed ||
    contour.segments.length < 2 ||
    !(
      (firstPoint.segmentIndex === 0 &&
        secondPoint.segmentIndex === contour.segments.length - 1) ||
      (secondPoint.segmentIndex === 0 &&
        firstPoint.segmentIndex === contour.segments.length - 1)
    )
  ) {
    return null;
  }

  const nextSegments = contour.segments.map(cloneSegment);
  const firstSegment = nextSegments[0];
  const lastSegment = nextSegments.at(-1);

  if (!(firstSegment && lastSegment)) {
    return null;
  }

  if (arePointsCoincident(firstSegment.point, lastSegment.point)) {
    nextSegments[0] = {
      ...firstSegment,
      handleIn: cloneHandle(lastSegment.handleIn),
      pointType: getJoinedPointType(lastSegment, firstSegment),
    };
    nextSegments.pop();
  }

  return {
    contours: contours.map((currentContour, currentContourIndex) => {
      if (currentContourIndex !== contourIndex) {
        return currentContour;
      }

      return {
        ...cloneContour(contour),
        closed: true,
        segments: nextSegments,
      };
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

const getJoinedSegments = (
  orientedFirstContour: VectorContourDocument,
  orientedSecondContour: VectorContourDocument
) => {
  const firstJoinSegment = orientedFirstContour.segments.at(-1);
  const secondJoinSegment = orientedSecondContour.segments[0];

  if (!(
    firstJoinSegment &&
    secondJoinSegment &&
    arePointsCoincident(firstJoinSegment.point, secondJoinSegment.point)
  )) {
    return [
      ...orientedFirstContour.segments,
      ...orientedSecondContour.segments,
    ];
  }

  return [
    ...orientedFirstContour.segments.slice(0, -1),
    {
      ...cloneSegment(firstJoinSegment),
      handleOut: cloneHandle(secondJoinSegment.handleOut),
      pointType: getJoinedPointType(firstJoinSegment, secondJoinSegment),
    },
    ...orientedSecondContour.segments.slice(1),
  ];
};

export const getPathContourJoinResult = (
  contours: VectorContourDocument[],
  points: PathPoint[]
) => {
  if (points.length !== 2 || isSamePoint(points[0], points[1])) {
    return null;
  }

  const [firstPoint, secondPoint] = points;
  const firstContour = contours[firstPoint.contourIndex];
  const secondContour = contours[secondPoint.contourIndex];

  if (!(firstContour && secondContour)) {
    return null;
  }

  if (!(
    isEndpoint(firstContour, firstPoint.segmentIndex) &&
    isEndpoint(secondContour, secondPoint.segmentIndex)
  )) {
    return null;
  }

  if (firstPoint.contourIndex === secondPoint.contourIndex) {
    return getSameContourJoinResult(
      contours,
      firstPoint.contourIndex,
      firstPoint,
      secondPoint,
      firstContour
    );
  }

  const orientedFirstContour =
    firstPoint.segmentIndex === 0
      ? reverseContour(firstContour)
      : cloneContour(firstContour);
  const orientedSecondContour =
    secondPoint.segmentIndex === 0
      ? cloneContour(secondContour)
      : reverseContour(secondContour);
  const joinedContour = {
    ...cloneContour(firstContour),
    closed: false,
    segments: getJoinedSegments(orientedFirstContour, orientedSecondContour),
  };
  const insertIndex = Math.min(
    firstPoint.contourIndex,
    secondPoint.contourIndex
  );
  const nextContours = contours.filter((_, contourIndex) => {
    return (
      contourIndex !== firstPoint.contourIndex &&
      contourIndex !== secondPoint.contourIndex
    );
  });

  nextContours.splice(insertIndex, 0, joinedContour);

  return {
    contours: nextContours,
    primaryPoint: {
      contourIndex: insertIndex,
      segmentIndex: orientedFirstContour.segments.length - 1,
    },
    selectedPoints: [
      {
        contourIndex: insertIndex,
        segmentIndex: orientedFirstContour.segments.length - 1,
      },
    ],
  };
};
