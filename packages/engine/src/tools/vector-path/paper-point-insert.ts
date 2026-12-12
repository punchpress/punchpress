import type {
  VectorContourDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import type paper from "paper";
import { getGestureTolerancePx } from "../../nodes/primitives/pointer-distance";

const INSERT_HIT_TEST_OPTIONS = {
  fill: false,
  stroke: true,
  tolerance: getGestureTolerancePx("vectorSegmentInsertHit"),
};

const HANDLE_EPSILON = 0.01;

export interface VectorPathInsertTarget {
  contourIndex: number;
  curveIndex: number;
  offset: number;
}

const getHandleLength = (handle: paper.Point) => {
  return Math.hypot(handle.x, handle.y);
};

const getPointType = (
  segment: paper.Segment
): VectorSegmentDocument["pointType"] => {
  return getHandleLength(segment.handleIn) > HANDLE_EPSILON ||
    getHandleLength(segment.handleOut) > HANDLE_EPSILON
    ? "smooth"
    : "corner";
};

const toDocumentHandle = (point: paper.Point) => {
  return {
    x: point.x,
    y: point.y,
  };
};

const toDocumentSegment = (
  segment: paper.Segment,
  pointType: VectorSegmentDocument["pointType"]
): VectorSegmentDocument => {
  return {
    handleIn: toDocumentHandle(segment.handleIn),
    handleOut: toDocumentHandle(segment.handleOut),
    point: toDocumentHandle(segment.point),
    pointType,
  };
};

export const createLocalContourPath = (
  scope: paper.PaperScope,
  contour: VectorContourDocument
): paper.Path => {
  const path = new scope.Path({
    closed: contour.closed,
    insert: false,
    strokeColor: "black",
    strokeWidth: 1,
  });

  for (const segment of contour.segments) {
    path.add(
      new scope.Segment(
        new scope.Point(segment.point.x, segment.point.y),
        new scope.Point(segment.handleIn.x, segment.handleIn.y),
        new scope.Point(segment.handleOut.x, segment.handleOut.y)
      )
    );
  }

  return path;
};

export const findVectorPathInsertTarget = (
  paths: readonly paper.Path[],
  point: paper.Point
): VectorPathInsertTarget | null => {
  for (const path of paths) {
    const hit = path.hitTest(point, INSERT_HIT_TEST_OPTIONS);

    if (hit?.location && typeof path.data?.contourIndex === "number") {
      return {
        contourIndex: path.data.contourIndex,
        curveIndex: hit.location.curve.index,
        offset: hit.location.offset,
      };
    }
  }

  return null;
};

export const splitVectorContourAtOffset = (
  scope: paper.PaperScope,
  contour: VectorContourDocument,
  target: VectorPathInsertTarget
) => {
  const path = createLocalContourPath(scope, contour);
  const insertedSegment = path.divideAt(target.offset);

  if (!insertedSegment) {
    return null;
  }

  const insertedIndex = path.segments.indexOf(insertedSegment);

  return {
    contourIndex: target.contourIndex,
    segmentIndex: insertedIndex,
    segments: path.segments.map((segment, index) => {
      if (index < insertedIndex) {
        return toDocumentSegment(
          segment,
          contour.segments[index]?.pointType || "corner"
        );
      }

      if (index > insertedIndex) {
        return toDocumentSegment(
          segment,
          contour.segments[index - 1]?.pointType || "corner"
        );
      }

      return toDocumentSegment(segment, getPointType(segment));
    }),
  };
};
