import type { ShapeNodeDocument } from "@punchpress/punch-schema";
import { getPaintExtent } from "../../appearance/paint-extent";
import type {
  Bounds,
  BoundsEdges,
  Point,
  ResizeHandle,
} from "./geometry-types";
import { round } from "./math";
import { getFromCenterPointer, getNodeWorldCenter } from "./resize-from-center";
import {
  getNodeLocalPoint,
  getNodeTransformForPinnedWorldPoint,
} from "./rotation";

const RESIZE_DIRECTION_EPSILON = 0.0001;

const isCornerHandle = (handle: string) => {
  return handle.length === 2;
};

const getStrokeInset = (node: ShapeNodeDocument) => {
  return getPaintExtent(node).outsideReach;
};

const getMinimumOuterSize = (node: ShapeNodeDocument) => {
  return 1 + getStrokeInset(node) * 2;
};

const getClampedFreeformBounds = (
  bounds: BoundsEdges,
  pointerLocal: Point,
  handle: string,
  node: ShapeNodeDocument
) => {
  const minOuterWidth = getMinimumOuterSize(node);
  const minOuterHeight = getMinimumOuterSize(node);

  let horizontalHandle = "";
  let verticalHandle = "";
  let minX = bounds.minX;
  let maxX = bounds.maxX;
  let minY = bounds.minY;
  let maxY = bounds.maxY;

  if (handle.endsWith("w") || handle.endsWith("e")) {
    const fixedX = handle.endsWith("w") ? bounds.maxX : bounds.minX;
    horizontalHandle =
      Math.abs(pointerLocal.x - fixedX) <= RESIZE_DIRECTION_EPSILON
        ? handle.endsWith("w")
          ? "w"
          : "e"
        : pointerLocal.x < fixedX
          ? "w"
          : "e";
    minX = Math.min(pointerLocal.x, fixedX);
    maxX = Math.max(pointerLocal.x, fixedX);

    if (maxX - minX < minOuterWidth) {
      if (horizontalHandle === "w") {
        minX = fixedX - minOuterWidth;
        maxX = fixedX;
      } else {
        minX = fixedX;
        maxX = fixedX + minOuterWidth;
      }
    }
  }

  if (handle.startsWith("n") || handle.startsWith("s")) {
    const fixedY = handle.startsWith("n") ? bounds.maxY : bounds.minY;
    verticalHandle =
      Math.abs(pointerLocal.y - fixedY) <= RESIZE_DIRECTION_EPSILON
        ? handle.startsWith("n")
          ? "n"
          : "s"
        : pointerLocal.y < fixedY
          ? "n"
          : "s";
    minY = Math.min(pointerLocal.y, fixedY);
    maxY = Math.max(pointerLocal.y, fixedY);

    if (maxY - minY < minOuterHeight) {
      if (verticalHandle === "n") {
        minY = fixedY - minOuterHeight;
        maxY = fixedY;
      } else {
        minY = fixedY;
        maxY = fixedY + minOuterHeight;
      }
    }
  }

  return {
    handle: `${verticalHandle}${horizontalHandle}`,
    maxX,
    maxY,
    minX,
    minY,
  };
};

const getAspectLockedBounds = (
  baseBounds: BoundsEdges,
  rawBounds: BoundsEdges,
  originalHandle: string,
  resizeHandle: string,
  node: ShapeNodeDocument
): BoundsEdges => {
  const baseWidth = baseBounds.maxX - baseBounds.minX;
  const baseHeight = baseBounds.maxY - baseBounds.minY;
  const rawWidth = rawBounds.maxX - rawBounds.minX;
  const rawHeight = rawBounds.maxY - rawBounds.minY;
  const minOuterWidth = getMinimumOuterSize(node);
  const minOuterHeight = getMinimumOuterSize(node);
  const scale = Math.max(
    rawWidth / baseWidth,
    rawHeight / baseHeight,
    minOuterWidth / baseWidth,
    minOuterHeight / baseHeight
  );
  const nextWidth = baseWidth * scale;
  const nextHeight = baseHeight * scale;
  const fixedX = originalHandle.endsWith("w")
    ? baseBounds.maxX
    : baseBounds.minX;
  const fixedY = originalHandle.startsWith("n")
    ? baseBounds.maxY
    : baseBounds.minY;

  return {
    maxX: resizeHandle.endsWith("w") ? fixedX : fixedX + nextWidth,
    maxY: resizeHandle.startsWith("n") ? fixedY : fixedY + nextHeight,
    minX: resizeHandle.endsWith("w") ? fixedX - nextWidth : fixedX,
    minY: resizeHandle.startsWith("n") ? fixedY - nextHeight : fixedY,
  };
};

const getBoundsForHandle = (bounds: BoundsEdges, handle: string): Point => {
  switch (handle) {
    case "e":
      return { x: bounds.minX, y: 0 };
    case "n":
      return { x: 0, y: bounds.maxY };
    case "ne":
      return { x: bounds.minX, y: bounds.maxY };
    case "nw":
      return { x: bounds.maxX, y: bounds.maxY };
    case "s":
      return { x: 0, y: bounds.minY };
    case "se":
      return { x: bounds.minX, y: bounds.minY };
    case "sw":
      return { x: bounds.maxX, y: bounds.minY };
    case "w":
      return { x: bounds.maxX, y: 0 };
    default:
      return { x: bounds.minX, y: bounds.minY };
  }
};

const getShapeBounds = (
  nodeWidth: number,
  nodeHeight: number,
  strokeInset: number
): Bounds => {
  return {
    height: nodeHeight + strokeInset * 2,
    maxX: nodeWidth / 2 + strokeInset,
    maxY: nodeHeight / 2 + strokeInset,
    minX: -(nodeWidth / 2) - strokeInset,
    minY: -(nodeHeight / 2) - strokeInset,
    width: nodeWidth + strokeInset * 2,
  };
};

export const getResizedShapeNodeUpdate = (
  node: ShapeNodeDocument,
  bounds: BoundsEdges,
  anchorCanvas: Point | null | undefined,
  pointCanvas: Point | null | undefined,
  handle: ResizeHandle | string | null | undefined,
  { fromCenter = false, preserveAspectRatio = false } = {}
) => {
  if (!(anchorCanvas && pointCanvas && handle)) {
    return null;
  }

  const rawPointerLocal = getNodeLocalPoint(node, bounds, pointCanvas);
  const pointerLocal = fromCenter
    ? getFromCenterPointer(bounds, rawPointerLocal, handle)
    : rawPointerLocal;
  const rawBounds = getClampedFreeformBounds(
    bounds,
    pointerLocal,
    handle,
    node
  );
  const resizeHandle = rawBounds.handle;
  const nextBounds =
    preserveAspectRatio && isCornerHandle(handle)
      ? getAspectLockedBounds(bounds, rawBounds, handle, resizeHandle, node)
      : rawBounds;
  const strokeInset = getStrokeInset(node);
  const width = round(
    Math.max(1, nextBounds.maxX - nextBounds.minX - strokeInset * 2),
    2
  );
  const height = round(
    Math.max(1, nextBounds.maxY - nextBounds.minY - strokeInset * 2),
    2
  );
  const nextShapeBounds = getShapeBounds(width, height, strokeInset);

  return {
    height,
    transform: fromCenter
      ? getNodeTransformForPinnedWorldPoint(
          node,
          nextShapeBounds,
          { x: 0, y: 0 },
          getNodeWorldCenter(node, bounds)
        )
      : getNodeTransformForPinnedWorldPoint(
          node,
          nextShapeBounds,
          getBoundsForHandle(nextShapeBounds, resizeHandle),
          anchorCanvas
        ),
    width,
  };
};
