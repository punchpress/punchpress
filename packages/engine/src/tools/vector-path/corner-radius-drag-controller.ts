import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { hasPointerMovedAtLeast } from "../../nodes/primitives/pointer-distance";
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
  const dragStartSession = editor.getEditablePathSession(nodeId);
  const dragStartContours = dragStartSession?.contours || contours;
  let didChange = false;
  let didStartDrag = false;
  let historyMark: string | null = null;
  let isAtMax = false;

  const beginDragInteraction = () => {
    if (didStartDrag) {
      return true;
    }

    historyMark = editor.markHistoryStep("edit vector path");

    if (!historyMark) {
      return false;
    }

    didStartDrag = true;
    onDragStateChange?.(dragSession);
    onActiveCursorChange(true);
    return true;
  };

  const updateActiveDragState = (nextCornerRadius: number) => {
    const appliedRadius = editor.getPathPointCornerRadius(nodeId, pathPoint);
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
        nextCornerRadius - editor.getPathPointCornerRadius(nodeId, pathPoint)
      ) <= 0.01
    ) {
      return;
    }

    if (editor.getNode(nodeId)?.type === "shape") {
      if (editor.setPathCornerRadius(nextCornerRadius, nodeId)) {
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

    if (editor.updateEditablePath(nodeId, nextContours)) {
      didChange = true;
    }

    updateActiveDragState(nextCornerRadius);
  };

  const handleMove = (
    clientPoint: VectorPoint2D,
    canvasPoint: VectorPoint2D
  ) => {
    const nextSession = editor.getEditablePathSession(nodeId);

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
      editor.cancelGesture(historyMark);
      return;
    }

    if (didChange && historyMark) {
      editor.commitHistoryStep(historyMark);
      return;
    }

    if (historyMark) {
      editor.revertToMark(historyMark);
    }

    if (!editor.isPathEditing(nodeId)) {
      editor.startPathEditing(nodeId);
    }

    editor.setPathEditingPoints([pathPoint], pathPoint);
  };

  return {
    finish,
    handleMove,
  };
};
