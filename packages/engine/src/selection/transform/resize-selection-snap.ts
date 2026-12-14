import type { Editor } from "../../editor";
import type { Point } from "../../nodes";
import { SNAP_SCREEN_PX, snapPoint } from "../snapping/snap-match";
import { getSnapTargets } from "../snapping/snap-targets";
import type { ResizeSelectionSession } from "./transform-session-types";

export const clearResizeSnap = (
  editor: Editor,
  pointCanvas: Point | undefined
) => {
  editor.selection.setSnapGuides([]);
  return pointCanvas;
};

export const getSnappedResizePoint = (
  editor: Editor,
  session: ResizeSelectionSession | null | undefined,
  pointCanvas: Point | undefined
) => {
  if (!(
    pointCanvas &&
    session &&
    "handle" in session &&
    session.baseSnapBounds &&
    !session.baseNode.transform?.rotation
  )) {
    return clearResizeSnap(editor, pointCanvas);
  }

  const handle = session.handle;
  session.snapTargets ??= getSnapTargets(editor, session.nodeIds);
  const result = snapPoint(pointCanvas, session.snapTargets, {
    axes: {
      x: handle.endsWith("e") || handle.endsWith("w"),
      y: handle.startsWith("n") || handle.startsWith("s"),
    },
    span: session.baseSnapBounds,
    threshold: SNAP_SCREEN_PX / editor.viewport.zoom,
  });

  editor.selection.setSnapGuides(result.guides);
  return result.point;
};
