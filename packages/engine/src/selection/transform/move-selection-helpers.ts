import type { Point } from "../../nodes/primitives/geometry-types";
import type {
  MoveSelectionSession,
  TransformDragEvent,
} from "./transform-session-types";

export const getAbsoluteMoveDelta = (
  session: MoveSelectionSession | null | undefined,
  {
    dragEvents = undefined,
    left = undefined,
    top = undefined,
  }: {
    dragEvents?: readonly TransformDragEvent[];
    left?: number;
    top?: number;
  } = {}
): Point | null => {
  if (!session) {
    return null;
  }

  if (
    session.nodeIds.length === 1 &&
    typeof left === "number" &&
    Number.isFinite(left) &&
    typeof top === "number" &&
    Number.isFinite(top)
  ) {
    const nodeId = session.nodeIds[0];
    const bbox = session.baseBBoxes.get(nodeId);
    const transform = session.baseTransforms.get(nodeId);

    if (!(bbox && transform)) {
      return null;
    }

    return {
      x: left - bbox.minX - transform.x,
      y: top - bbox.minY - transform.y,
    };
  }

  if (!(dragEvents && dragEvents.length > 0)) {
    return null;
  }

  const firstNodeId = session.nodeIds[0];
  const firstDragEvent =
    dragEvents.find((item) => item.target?.dataset.nodeId === firstNodeId) ||
    dragEvents[0];
  const bbox = session.baseBBoxes.get(firstNodeId);
  const transform = session.baseTransforms.get(firstNodeId);

  if (!(firstDragEvent && bbox && transform)) {
    return null;
  }

  return {
    x: firstDragEvent.left - bbox.minX - transform.x,
    y: firstDragEvent.top - bbox.minY - transform.y,
  };
};
