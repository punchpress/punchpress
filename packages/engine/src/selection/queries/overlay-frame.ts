import {
  type Bounds,
  type HasTransform,
  toTransformedWorldFrame,
} from "../../nodes";

export const getOverlayWorldFrame = (
  node: HasTransform,
  bounds: Bounds | null | undefined
) => {
  return toTransformedWorldFrame(node, bounds);
};
