import {
  type GestureTolerance,
  getPointerDistancePx as engineGetPointerDistancePx,
  hasPointerMovedAtLeast as engineHasPointerMovedAtLeast,
} from "@punchpress/engine";

export const getPointerDistancePx = (
  from: { x: number; y: number },
  to: { x: number; y: number }
) => {
  return engineGetPointerDistancePx(from, to);
};

export const hasPointerMovedAtLeast = (
  from: { x: number; y: number },
  to: { x: number; y: number },
  tolerance: GestureTolerance
) => {
  return engineHasPointerMovedAtLeast(from, to, tolerance);
};
