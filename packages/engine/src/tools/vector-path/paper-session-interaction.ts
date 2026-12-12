import type paper from "paper";
import { getGestureTolerancePx } from "../../nodes/primitives/pointer-distance";
import { isVectorPathPointRole } from "../../nodes/vector/path-edit-interaction";
import type { VectorPathPointRole } from "./types";

const HIT_TEST_OPTIONS = {
  fill: true,
  stroke: true,
  tolerance: getGestureTolerancePx("vectorPathHit"),
};

export interface VectorDragModifierState {
  constrainAngle: boolean;
  convertAnchorToSmooth: boolean;
  preserveSmoothCoupling: boolean;
}

export const findPathBodyHit = (
  paths: readonly paper.Path[],
  point: paper.Point
): paper.Path | null => {
  const directPathHit = paths.find((path) => path.hitTest(point));

  if (directPathHit) {
    return directPathHit;
  }

  return paths.find((path) => path.closed && path.contains(point)) || null;
};

export const getInteractiveHit = (
  scope: paper.PaperScope,
  point: paper.Point
): paper.HitResult | null => {
  const hits = scope.project.hitTestAll(point, HIT_TEST_OPTIONS);

  return (
    hits.find((hit) => isVectorPathPointRole(hit?.item?.data?.role)) ||
    hits.find((hit) => hit?.item?.data?.role === "path") ||
    null
  );
};

export const getDragModifierState = (
  nativeEvent: MouseEvent | null | undefined,
  role: VectorPathPointRole
): VectorDragModifierState => {
  const isAnchor = role === "anchor";
  const isHandle = role === "handle-in" || role === "handle-out";
  const convertAnchorToSmooth = Boolean(isAnchor && nativeEvent?.altKey);

  return {
    constrainAngle: Boolean(
      nativeEvent?.shiftKey && (isHandle || convertAnchorToSmooth)
    ),
    convertAnchorToSmooth,
    preserveSmoothCoupling: !(isHandle && nativeEvent?.altKey),
  };
};
