import type {
  BoundsEdges,
  HasTransform,
  Point,
  ResizeHandle,
} from "./geometry-types";
import { getLocalBoundsCenter, getNodeWorldPoint } from "./rotation";

/**
 * Maps a local pointer onto the equivalent edge-anchored pointer so a box
 * resize grows by twice the drag on each axis the handle controls.
 */
export const getFromCenterPointer = (
  bounds: BoundsEdges,
  pointerLocal: Point,
  handle: ResizeHandle | string
): Point => {
  const center = getLocalBoundsCenter(bounds);
  const fixedX = handle.endsWith("w") ? bounds.maxX : bounds.minX;
  const fixedY = handle.startsWith("n") ? bounds.maxY : bounds.minY;

  return {
    x: fixedX + (pointerLocal.x - center.x) * 2,
    y: fixedY + (pointerLocal.y - center.y) * 2,
  };
};

export const getNodeWorldCenter = (node: HasTransform, bounds: BoundsEdges) => {
  return getNodeWorldPoint(node, bounds, getLocalBoundsCenter(bounds));
};
