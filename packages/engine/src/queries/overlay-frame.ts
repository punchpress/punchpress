import { toTransformedWorldFrame } from "../nodes/node-frame-utils";
import type { Bounds, HasTransform } from "../primitives/geometry-types";

export const getOverlayWorldFrame = (
  node: HasTransform,
  bounds: Bounds | null | undefined
) => {
  return toTransformedWorldFrame(node, bounds);
};
