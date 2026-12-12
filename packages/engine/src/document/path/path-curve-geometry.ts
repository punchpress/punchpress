import type {
  PathNodeDocument,
  VectorContourDocument,
  VectorHandleDocument,
  VectorSegmentDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { PathEditingPointRef } from "../../nodes/node-capabilities-types";
import { getPathNodeContours } from "../../nodes/path/path-contours";
import type {
  Point,
  TransformFrame,
} from "../../nodes/primitives/geometry-types";
import {
  getLocalPointFromTransformFrame,
  getNodeWorldTransform,
  getWorldPointFromTransformFrame,
  rotateVector,
} from "../../nodes/primitives/rotation";

export const cloneHandle = (
  handle: VectorHandleDocument
): VectorHandleDocument => ({
  x: handle.x,
  y: handle.y,
});

export const cloneSegment = (
  segment: VectorSegmentDocument
): VectorSegmentDocument => ({
  ...segment,
  handleIn: cloneHandle(segment.handleIn),
  handleOut: cloneHandle(segment.handleOut),
  point: cloneHandle(segment.point),
});

export const cloneContour = (
  contour: VectorContourDocument
): VectorContourDocument => ({
  ...contour,
  segments: contour.segments.map(cloneSegment),
});

const getPathTransformFrame = (
  editor: Editor,
  node: PathNodeDocument
): TransformFrame | null => {
  const bbox = editor.getNodeGeometry(node.id)?.bbox;

  return bbox ? getNodeWorldTransform(node, bbox) : null;
};

const transformVectorBetweenFrames = (
  vector: VectorHandleDocument,
  sourceFrame: TransformFrame,
  targetFrame: TransformFrame
): VectorHandleDocument => {
  const rotated = rotateVector(
    {
      x: vector.x * sourceFrame.scaleX,
      y: vector.y * sourceFrame.scaleY,
    },
    sourceFrame.rotation
  );
  const unrotated = rotateVector(rotated, -targetFrame.rotation);

  return {
    x: unrotated.x / (targetFrame.scaleX || 1),
    y: unrotated.y / (targetFrame.scaleY || 1),
  };
};

const transformSegmentBetweenNodes = (
  segment: VectorSegmentDocument,
  sourceFrame: TransformFrame,
  targetFrame: TransformFrame
): VectorSegmentDocument => {
  const worldPoint = getWorldPointFromTransformFrame(
    sourceFrame,
    segment.point
  );
  const point = getLocalPointFromTransformFrame(targetFrame, worldPoint);

  return {
    ...segment,
    handleIn: transformVectorBetweenFrames(
      segment.handleIn,
      sourceFrame,
      targetFrame
    ),
    handleOut: transformVectorBetweenFrames(
      segment.handleOut,
      sourceFrame,
      targetFrame
    ),
    point,
  };
};

const transformContourBetweenNodes = (
  contour: VectorContourDocument,
  sourceFrame: TransformFrame,
  targetFrame: TransformFrame
): VectorContourDocument => {
  return {
    ...cloneContour(contour),
    segments: contour.segments.map((segment) => {
      return transformSegmentBetweenNodes(segment, sourceFrame, targetFrame);
    }),
  };
};

export const getContoursInTargetNodeSpace = (
  editor: Editor,
  targetNode: PathNodeDocument,
  pathNodes: readonly PathNodeDocument[]
): VectorContourDocument[] | null => {
  const targetFrame = getPathTransformFrame(editor, targetNode);

  if (!targetFrame) {
    return null;
  }

  const contours: VectorContourDocument[] = [];

  for (const pathNode of pathNodes) {
    const sourceFrame = getPathTransformFrame(editor, pathNode);

    if (!sourceFrame) {
      return null;
    }

    for (const contour of getPathNodeContours(pathNode)) {
      contours.push(
        pathNode.id === targetNode.id
          ? cloneContour(contour)
          : transformContourBetweenNodes(contour, sourceFrame, targetFrame)
      );
    }
  }

  return contours;
};

const getOpenPathEndpointPoints = (
  contours: readonly VectorContourDocument[]
): PathEditingPointRef[] => {
  return contours.flatMap((contour, contourIndex) => {
    if (contour.closed || contour.segments.length < 2) {
      return [];
    }

    return [
      { contourIndex, segmentIndex: 0 },
      {
        contourIndex,
        segmentIndex: contour.segments.length - 1,
      },
    ];
  });
};

const getPointDistance = (left: Point, right: Point) => {
  return Math.hypot(left.x - right.x, left.y - right.y);
};

export const getNearestEndpointPair = (
  contours: readonly VectorContourDocument[]
): [PathEditingPointRef, PathEditingPointRef] | null => {
  const endpoints = getOpenPathEndpointPoints(contours);
  let nearestPair: [PathEditingPointRef, PathEditingPointRef] | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const firstPoint of endpoints) {
    for (const secondPoint of endpoints) {
      if (firstPoint.contourIndex === secondPoint.contourIndex) {
        continue;
      }

      const firstSegment =
        contours[firstPoint.contourIndex]?.segments[firstPoint.segmentIndex];
      const secondSegment =
        contours[secondPoint.contourIndex]?.segments[secondPoint.segmentIndex];

      if (!(firstSegment && secondSegment)) {
        continue;
      }

      const distance = getPointDistance(
        firstSegment.point,
        secondSegment.point
      );

      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestPair = [firstPoint, secondPoint];
      }
    }
  }

  return nearestPair;
};
