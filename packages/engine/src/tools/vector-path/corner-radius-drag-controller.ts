import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { hasPointerMovedAtLeast } from "../../nodes";
import { getVectorCornerRadiusDragContours } from "./corner-radius-drag";
import { getVectorCornerRadiusFromWidgetDragDelta } from "./corner-widget-geometry";
import type {
  VectorCornerDragScope,
  VectorCornerDragSession,
  VectorCornerWidgetGeometry,
  VectorPathPoint,
  VectorPoint2D,
} from "./types";

const CORNER_RADIUS_MAX_EPSILON = 0.01;
const roundDelta = (value: number) => Math.round(value * 100) / 100;

export interface CreateVectorCornerRadiusDragControllerOptions {
  contours: VectorContourDocument[];
  dragScope: VectorCornerDragScope;
  dragSession: VectorCornerDragSession | null;
  dragStartClientPoint: VectorPoint2D;
  dragStartGeometry: VectorCornerWidgetGeometry;
  dragStartPoint: VectorPoint2D;
  dragStartRadius: number;
  editor: Editor;
  nodeId: string;
  onActiveCursorChange: (active: boolean) => void;
  onDragStateChange?:
    | ((session: VectorCornerDragSession | null) => void)
    | null;
  pathPoint: VectorPathPoint;
  selectedPoints: readonly VectorPathPoint[];
}

export const createVectorCornerRadiusDragController = ({
  contours,
  dragScope,
  dragSession,
  dragStartClientPoint,
  dragStartGeometry,
  dragStartPoint,
  dragStartRadius,
  editor,
  nodeId,
  onActiveCursorChange,
  onDragStateChange,
  pathPoint,
  selectedPoints,
}: CreateVectorCornerRadiusDragControllerOptions) => {
  const dragStartSession = editor.nodes.getEditablePathSession(nodeId);
  const dragStartContours = dragStartSession?.contours || contours;
  let didChange = false;
  let didStartDrag = false;
  let historyMark: string | null = null;
  let isAtMax = false;

  const beginDragInteraction = () => {
    if (didStartDrag) {
      return true;
    }

    historyMark = editor.history.mark("edit vector path");

    if (!historyMark) {
      return false;
    }

    didStartDrag = true;
    onDragStateChange?.(dragSession);
    onActiveCursorChange(true);
    return true;
  };

  const updateActiveDragState = (nextCornerRadius: number) => {
    const appliedRadius = editor.document.paths.corners.getPointRadius(
      nodeId,
      pathPoint
    );
    const nextIsAtMax =
      dragStartGeometry.maxRadius - appliedRadius <= CORNER_RADIUS_MAX_EPSILON;

    if (nextIsAtMax !== isAtMax) {
      isAtMax = nextIsAtMax;
    }

    onDragStateChange?.(
      dragSession
        ? {
            ...dragSession,
            displayRadius: nextCornerRadius,
            isAtMax,
          }
        : null
    );
  };

  const applyDragMove = (canvasPoint: VectorPoint2D) => {
    const nextCornerRadius = roundDelta(
      getVectorCornerRadiusFromWidgetDragDelta(
        dragStartGeometry,
        dragStartPoint,
        canvasPoint,
        dragStartRadius
      )
    );

    if (
      Math.abs(
        nextCornerRadius -
          editor.document.paths.corners.getPointRadius(nodeId, pathPoint)
      ) <= 0.01
    ) {
      return;
    }

    if (editor.nodes.get(nodeId)?.type === "shape") {
      if (editor.document.paths.corners.setRadius(nextCornerRadius, nodeId)) {
        didChange = true;
      }

      updateActiveDragState(nextCornerRadius);
      return;
    }

    const nextContours = getVectorCornerRadiusDragContours({
      contours: dragStartContours,
      dragScope,
      point: pathPoint,
      radius: nextCornerRadius,
      selectedPoints,
    });

    if (!nextContours) {
      return;
    }

    if (editor.document.paths.updateEditable(nodeId, nextContours)) {
      didChange = true;
    }

    updateActiveDragState(nextCornerRadius);
  };

  const handleMove = (
    clientPoint: VectorPoint2D,
    canvasPoint: VectorPoint2D
  ) => {
    const nextSession = editor.nodes.getEditablePathSession(nodeId);

    if (nextSession?.backend !== "vector-path") {
      return;
    }

    const movedEnough =
      didStartDrag ||
      hasPointerMovedAtLeast(
        dragStartClientPoint,
        clientPoint,
        "vectorCornerRadiusHandleDrag"
      );

    if (!movedEnough) {
      return;
    }

    if (!beginDragInteraction()) {
      return;
    }

    applyDragMove(canvasPoint);
  };

  const finish = (cancel: boolean) => {
    onDragStateChange?.(null);
    onActiveCursorChange(false);

    if (cancel) {
      editor.history.cancelGesture(historyMark);
      return;
    }

    if (didChange && historyMark) {
      editor.history.commit(historyMark);
      return;
    }

    if (historyMark) {
      editor.history.revertToMark(historyMark);
    }

    if (!editor.tools.pathEditing.isActive(nodeId)) {
      editor.tools.pathEditing.start(nodeId);
    }

    editor.tools.pathEditing.setPoints([pathPoint], pathPoint);
  };

  return {
    finish,
    handleMove,
  };
};
