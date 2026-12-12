import type paper from "paper";
import type { Editor } from "../../editor";
import type { PaperSessionChromeController } from "./paper-session-chrome";
import {
  getDragModifierState,
  getInteractiveHit,
} from "./paper-session-interaction";
import { createPaperSessionNodeDragController } from "./paper-session-node-drag";
import { createPaperSessionPointDragController } from "./paper-session-point-drag";
import { createPaperSessionPointerController } from "./paper-session-pointer";
import type { PaperSessionSceneController } from "./paper-session-scene";
import type { VectorPaperSessionState } from "./paper-session-state";
import type { PaperToolEvent, VectorPaperSessionHost } from "./types";

interface CreatePaperSessionToolControllerOptions {
  chrome: PaperSessionChromeController;
  editor: Editor;
  host: VectorPaperSessionHost;
  nodeId: string;
  onExitPathEditing: () => void;
  onHistoryCommit: (historyMark: string | null) => void;
  onHistoryStart: () => string | null;
  scene: PaperSessionSceneController;
  scope: paper.PaperScope;
  state: VectorPaperSessionState;
}

export interface PaperSessionToolController {
  destroy: () => void;
  resetInteractionChrome: () => void;
}

export const createPaperSessionToolController = ({
  chrome,
  editor,
  host,
  nodeId,
  onExitPathEditing,
  onHistoryCommit,
  onHistoryStart,
  scene,
  scope,
  state,
}: CreatePaperSessionToolControllerOptions): PaperSessionToolController => {
  const nodeDrag = createPaperSessionNodeDragController({
    chrome,
    editor,
    host,
    nodeId,
    state,
  });
  const pointDrag = createPaperSessionPointDragController({
    chrome,
    state,
  });
  const pointer = createPaperSessionPointerController({
    chrome,
    editor,
    nodeDrag,
    nodeId,
    onExitPathEditing,
    onHistoryStart,
    scope,
    state,
  });

  const tool = new scope.Tool();

  tool.onMouseDown = (rawEvent: paper.ToolEvent) => {
    const event = rawEvent as PaperToolEvent;
    const hit = getInteractiveHit(scope, event.point);
    const role = hit?.item?.data?.role as string | undefined;
    const { bodyHit, insertTarget } = pointer.getPathInteraction(event.point);
    const isAdditiveSelection = Boolean(event.event?.shiftKey);

    if (
      hit &&
      (role === "anchor" || role === "handle-in" || role === "handle-out")
    ) {
      pointer.handlePointMouseDown(event, hit, role, isAdditiveSelection);
      return;
    }

    if (insertTarget) {
      state.pendingPress = {
        ...insertTarget,
        type: "insert",
      };
      chrome.setHoverCursorMode("insert");
      return;
    }

    if (nodeDrag.getExternalNodeId(event.event || null)) {
      state.pendingPress = {
        additive: isAdditiveSelection,
        origin: event.point.clone(),
        type: "empty",
      };
      chrome.setHoveredPoint(null);
      chrome.setHoverCursorMode(null);
      return;
    }

    if (bodyHit) {
      state.pendingPress = {
        type: "body",
      };
      chrome.setSelectedPoint(null);
      chrome.setHoverCursorMode("body");
      return;
    }

    state.pendingPress = {
      additive: isAdditiveSelection,
      origin: event.point.clone(),
      type: "empty",
    };
    chrome.setHoveredPoint(null);
  };

  tool.onMouseDrag = (rawEvent: paper.ToolEvent) => {
    const event = rawEvent as PaperToolEvent;

    if (state.nodeDragSession && event.event) {
      nodeDrag.updateNodeDrag(event.event);
      return;
    }

    if (pointer.updateSelectionMarqueeDrag(event)) {
      return;
    }

    pointer.beginPendingDrag(event);

    if (!state.activeDrag) {
      return;
    }

    const { contourIndex, role, segmentIndex } = state.activeDrag;

    pointDrag.updateDraggedGeometry(
      role,
      contourIndex,
      segmentIndex,
      event.point,
      event.event
        ? nodeDrag.getCanvasPoint(event.event.clientX, event.event.clientY)
        : null,
      getDragModifierState(event.event || null, role)
    );
  };

  tool.onMouseMove = (rawEvent: paper.ToolEvent) => {
    const event = rawEvent as PaperToolEvent;

    if (state.selectionMarquee) {
      return;
    }

    pointer.updateCursor(event.point, event.event || null);
  };

  tool.onMouseUp = (rawEvent: paper.ToolEvent) => {
    const event = rawEvent as PaperToolEvent;
    const pendingPress = state.pendingPress;

    if (state.nodeDragSession) {
      nodeDrag.endNodeDrag();
      pointer.updateCursor(event.point, event.event || null);
      return;
    }

    state.pendingPress = null;

    if (pointer.finalizeSelectionMarquee(event)) {
      return;
    }

    if (pointer.finalizePendingPress(pendingPress, event)) {
      return;
    }

    pointDrag.finalizeActivePointDrag();
    chrome.commitNode();

    state.activeDrag = null;
    state.isGeometryDragging = false;
    chrome.setEndpointDragTarget(null);
    chrome.setActiveCursorMode(null);

    if (state.historyMark) {
      onHistoryCommit(state.historyMark);
      state.historyMark = null;
    }

    scene.flushPendingScene();
    pointer.updateCursor(event.point, event.event || null);
  };

  return {
    destroy: () => {
      pointer.resetInteractionChrome();
      tool.onMouseDown = null;
      tool.onMouseDrag = null;
      tool.onMouseMove = null;
      tool.onMouseUp = null;
      tool.remove();
    },
    resetInteractionChrome: pointer.resetInteractionChrome,
  };
};
