import type paper from "paper";
import type { Editor } from "../../editor";
import { hasPointerMovedAtLeast } from "../../nodes/primitives/pointer-distance";
import type { PaperSessionChromeController } from "./paper-session-chrome";
import {
  focusNearestGroupAncestor,
  type PaperSessionNodeDragController,
} from "./paper-session-node-drag";
import { getAnchorSelectionsInRectangle } from "./paper-session-selection";
import type { VectorPaperSessionState } from "./paper-session-state";
import type { PaperToolEvent } from "./types";

interface CreatePaperSessionMarqueeDragControllerOptions {
  chrome: PaperSessionChromeController;
  editor: Editor;
  nodeDrag: PaperSessionNodeDragController;
  nodeId: string;
  onExitPathEditing: () => void;
  scope: paper.PaperScope;
  state: VectorPaperSessionState;
  updateCursor: (point: paper.Point, event?: MouseEvent | null) => void;
}

export interface PaperSessionMarqueeDragController {
  finalizeSelectionMarquee: (event: PaperToolEvent) => boolean;
  handleEmptyCanvasRelease: (event: PaperToolEvent) => void;
  updateSelectionMarqueeDrag: (event: paper.ToolEvent) => boolean;
}

export const createPaperSessionMarqueeDragController = ({
  chrome,
  editor,
  nodeDrag,
  nodeId,
  onExitPathEditing,
  scope,
  state,
  updateCursor,
}: CreatePaperSessionMarqueeDragControllerOptions): PaperSessionMarqueeDragController => {
  const updateSelectionMarqueeDrag = (event: paper.ToolEvent) => {
    if (state.pendingPress?.type !== "empty") {
      return false;
    }

    if (
      !state.selectionMarquee &&
      hasPointerMovedAtLeast(
        state.pendingPress.origin,
        event.point,
        "vectorSelectionMarqueeDrag"
      )
    ) {
      state.selectionMarquee = {
        additive: state.pendingPress.additive,
        current: event.point.clone(),
        origin: state.pendingPress.origin.clone(),
      };
      chrome.syncSelectionMarquee();
      chrome.setHoveredPoint(null);
      chrome.setHoverCursorMode(null);
    }

    if (state.selectionMarquee) {
      state.selectionMarquee.current = event.point.clone();
      chrome.syncSelectionMarquee();
      scope.view.update();
    }

    return true;
  };

  const finalizeSelectionMarquee = (event: PaperToolEvent) => {
    if (!state.selectionMarquee) {
      return false;
    }

    const selectedPointsInBox = getAnchorSelectionsInRectangle(
      state.contours,
      state.matrix,
      state.selectionMarquee.origin,
      state.selectionMarquee.current
    );
    const nextSelectedPoints = state.selectionMarquee.additive
      ? [...state.selectedPoints, ...selectedPointsInBox]
      : selectedPointsInBox;
    const nextPrimaryPoint =
      nextSelectedPoints.length === 1 ? (nextSelectedPoints[0] ?? null) : null;

    chrome.setSelectedPoints(nextSelectedPoints, nextPrimaryPoint);
    chrome.hideSelectionMarquee();
    updateCursor(event.point, event.event || null);
    return true;
  };

  const handleEmptyCanvasRelease = (event: PaperToolEvent) => {
    const hoveredNodeId = nodeDrag.getExternalNodeId(event.event || null);

    if (!(hoveredNodeId && hoveredNodeId !== nodeId)) {
      onExitPathEditing();
      return;
    }

    if (editor.canStartPathEditing(hoveredNodeId)) {
      focusNearestGroupAncestor(editor, hoveredNodeId);
      editor.startPathEditing(hoveredNodeId);
      return;
    }

    editor.select(hoveredNodeId);
  };

  return {
    finalizeSelectionMarquee,
    handleEmptyCanvasRelease,
    updateSelectionMarqueeDrag,
  };
};
