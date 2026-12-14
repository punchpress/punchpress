import type { Editor } from "../../editor";
import type { Point } from "../../nodes";
import { SNAP_SCREEN_PX, snapBounds } from "../snapping/snap-match";
import { getSnapTargets } from "../snapping/snap-targets";
import type { MoveSelectionSession } from "./transform-session-types";

const AXIS_LOCK_DEAD_ZONE_PX = 6;
const AXIS_LOCK_SWITCH_RATIO = 1.4;

export const getSnappedMoveOffset = (
  editor: Editor,
  session: MoveSelectionSession,
  offset: Point
) => {
  const bounds = session.baseSnapBounds;

  if (!bounds) {
    return { guides: [], offset };
  }

  session.snapTargets ??= getSnapTargets(editor, session.nodeIds);
  const result = snapBounds(
    {
      maxX: bounds.maxX + offset.x,
      maxY: bounds.maxY + offset.y,
      minX: bounds.minX + offset.x,
      minY: bounds.minY + offset.y,
    },
    session.snapTargets,
    { threshold: SNAP_SCREEN_PX / editor.viewport.zoom }
  );

  return {
    guides: result.guides,
    offset: { x: offset.x + result.delta.x, y: offset.y + result.delta.y },
  };
};

export const getAxisLockedOffset = (
  editor: Editor,
  session: MoveSelectionSession,
  offset: Point
) => {
  const absX = Math.abs(offset.x);
  const absY = Math.abs(offset.y);

  if (!session.lockedAxis) {
    if (
      Math.hypot(offset.x, offset.y) * editor.viewport.zoom <
      AXIS_LOCK_DEAD_ZONE_PX
    ) {
      return { x: 0, y: 0 };
    }
    session.lockedAxis = absX >= absY ? "x" : "y";
  } else if (
    session.lockedAxis === "x" &&
    absY > absX * AXIS_LOCK_SWITCH_RATIO
  ) {
    session.lockedAxis = "y";
  } else if (
    session.lockedAxis === "y" &&
    absX > absY * AXIS_LOCK_SWITCH_RATIO
  ) {
    session.lockedAxis = "x";
  }

  return session.lockedAxis === "x"
    ? { x: offset.x, y: 0 }
    : { x: 0, y: offset.y };
};
