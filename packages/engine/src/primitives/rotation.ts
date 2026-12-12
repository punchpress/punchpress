import {
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
  getNodeX,
  getNodeY,
} from "../nodes/text/model";
import type {
  Bounds,
  BoundsEdges,
  MaybeHasTransform,
  Point,
  TransformFrame,
} from "./geometry-types";
import { round } from "./math";

export const getLocalBoundsCenter = (bbox: BoundsEdges): Point => {
  return {
    x: (bbox.minX + bbox.maxX) / 2,
    y: (bbox.minY + bbox.maxY) / 2,
  };
};

export const getNodeRotationCenter = (
  node: MaybeHasTransform,
  bbox: BoundsEdges
): Point => {
  const localCenter = getLocalBoundsCenter(bbox);

  return {
    x: getNodeX(node) + localCenter.x,
    y: getNodeY(node) + localCenter.y,
  };
};

export const rotatePointAround = (
  point: Point,
  center: Point,
  rotation: number
): Point => {
  if (rotation === 0) {
    return point;
  }

  const angle = (rotation * Math.PI) / 180;
  const offsetX = point.x - center.x;
  const offsetY = point.y - center.y;

  return {
    x: center.x + offsetX * Math.cos(angle) - offsetY * Math.sin(angle),
    y: center.y + offsetX * Math.sin(angle) + offsetY * Math.cos(angle),
  };
};

export const rotateVector = (vector: Point, rotation: number): Point => {
  return rotatePointAround(vector, { x: 0, y: 0 }, rotation);
};

export const getNodeWorldTransform = (
  node: MaybeHasTransform,
  bbox: BoundsEdges
): TransformFrame => {
  const localCenter = getLocalBoundsCenter(bbox);

  return {
    localCenter,
    rotation: getNodeRotation(node) || 0,
    scaleX: getNodeScaleX(node) ?? 1,
    scaleY: getNodeScaleY(node) ?? 1,
    worldCenter: getNodeRotationCenter(node, bbox),
  };
};

export const getWorldPointFromTransformFrame = (
  frame: TransformFrame,
  point: Point
): Point => {
  const rotatedOffset = rotateVector(
    {
      x: (point.x - frame.localCenter.x) * frame.scaleX,
      y: (point.y - frame.localCenter.y) * frame.scaleY,
    },
    frame.rotation
  );

  return {
    x: frame.worldCenter.x + rotatedOffset.x,
    y: frame.worldCenter.y + rotatedOffset.y,
  };
};

export const getLocalPointFromTransformFrame = (
  frame: TransformFrame,
  point: Point
): Point => {
  const rotation = (frame.rotation * Math.PI) / 180;
  const offsetX = point.x - frame.worldCenter.x;
  const offsetY = point.y - frame.worldCenter.y;
  const unrotatedX =
    offsetX * Math.cos(-rotation) - offsetY * Math.sin(-rotation);
  const unrotatedY =
    offsetX * Math.sin(-rotation) + offsetY * Math.cos(-rotation);

  return {
    x: frame.localCenter.x + unrotatedX / (frame.scaleX || 1),
    y: frame.localCenter.y + unrotatedY / (frame.scaleY || 1),
  };
};

export const getNodeTransformForPinnedWorldPoint = (
  node: MaybeHasTransform,
  bbox: BoundsEdges,
  localPoint: Point,
  worldPoint: Point
) => {
  const frame = getNodeWorldTransform(node, bbox);
  const rotatedOffset = rotateVector(
    {
      x: (localPoint.x - frame.localCenter.x) * frame.scaleX,
      y: (localPoint.y - frame.localCenter.y) * frame.scaleY,
    },
    frame.rotation
  );

  return {
    x: round(worldPoint.x - frame.localCenter.x - rotatedOffset.x, 2),
    y: round(worldPoint.y - frame.localCenter.y - rotatedOffset.y, 2),
  };
};

export const getNodeWorldPoint = (
  node: MaybeHasTransform,
  bbox: BoundsEdges,
  point: Point
): Point => {
  return getWorldPointFromTransformFrame(
    getNodeWorldTransform(node, bbox),
    point
  );
};

export const getNodeWorldBounds = (
  node: MaybeHasTransform,
  bbox: BoundsEdges
): Bounds => {
  const frame = getNodeWorldTransform(node, bbox);
  const corners = [
    { x: bbox.minX, y: bbox.minY },
    { x: bbox.maxX, y: bbox.minY },
    { x: bbox.maxX, y: bbox.maxY },
    { x: bbox.minX, y: bbox.maxY },
  ].map((point) => getWorldPointFromTransformFrame(frame, point));
  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };
};

export const getNodeLocalPoint = (
  node: MaybeHasTransform,
  bbox: BoundsEdges,
  point: Point
): Point => {
  return getLocalPointFromTransformFrame(
    getNodeWorldTransform(node, bbox),
    point
  );
};

export const getRotatedNodeUpdate = (
  baseNode: MaybeHasTransform,
  bbox: BoundsEdges,
  selectionCenter: Point,
  deltaRotation: number
) => {
  const localCenter = getLocalBoundsCenter(bbox);
  const nextCenter = rotatePointAround(
    getNodeRotationCenter(baseNode, bbox),
    selectionCenter,
    deltaRotation
  );

  return {
    transform: {
      rotation: round((getNodeRotation(baseNode) || 0) + deltaRotation, 2),
      x: round(nextCenter.x - localCenter.x, 2),
      y: round(nextCenter.y - localCenter.y, 2),
    },
  };
};
