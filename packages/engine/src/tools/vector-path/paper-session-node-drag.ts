import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { PaperSessionChromeController } from "./paper-session-chrome";
import type { VectorPaperSessionState } from "./paper-session-state";
import type { VectorPaperSessionHost } from "./types";

const roundDelta = (value: number) => Math.round(value * 100) / 100;

export const focusNearestGroupAncestor = (editor: Editor, nodeId: string) => {
  let currentNode = editor.nodes.get(nodeId);

  while (currentNode && currentNode.parentId !== ROOT_PARENT_ID) {
    const parentNode = editor.nodes.get(currentNode.parentId);

    if (!parentNode) {
      return;
    }

    if (parentNode.type === "group") {
      editor.selection.setFocusedGroup(parentNode.id);
      return;
    }

    currentNode = parentNode;
  }
};

interface CreatePaperSessionNodeDragControllerOptions {
  chrome: PaperSessionChromeController;
  editor: Editor;
  host: VectorPaperSessionHost;
  nodeId: string;
  state: VectorPaperSessionState;
}

export interface PaperSessionNodeDragController {
  endNodeDrag: (cancel?: boolean) => void;
  getCanvasPoint: (
    clientX: number,
    clientY: number
  ) => { x: number; y: number };
  getExternalNodeId: (event: MouseEvent | null) => string | null;
  startNodeDrag: (nativeEvent: MouseEvent) => boolean;
  updateNodeDrag: (nativeEvent: MouseEvent) => void;
}

export const createPaperSessionNodeDragController = ({
  chrome,
  editor,
  host,
  nodeId,
  state,
}: CreatePaperSessionNodeDragControllerOptions): PaperSessionNodeDragController => {
  const getCanvasPoint = (clientX: number, clientY: number) => {
    return host.getCanvasPoint(clientX, clientY) || { x: 0, y: 0 };
  };

  const getExternalNodeId = (event: MouseEvent | null) => {
    if (!event) {
      return null;
    }

    return host.getExternalCanvasNodeId(nodeId, event.clientX, event.clientY);
  };

  const startNodeDrag = (nativeEvent: MouseEvent) => {
    state.nodeDragSession = editor.selection.transform.beginDrag({
      nodeId,
    });
    state.dragCanvasPoint = getCanvasPoint(
      nativeEvent.clientX,
      nativeEvent.clientY
    );

    if (!state.nodeDragSession) {
      state.dragCanvasPoint = null;
      return false;
    }

    chrome.setHoverCursorMode(null);
    chrome.setActiveCursorMode("body");
    editor.selection.setHoveredNode(null);
    chrome.setSelectedPoints([], null);
    return true;
  };

  const updateNodeDrag = (nativeEvent: MouseEvent) => {
    if (!(state.nodeDragSession && state.dragCanvasPoint)) {
      return;
    }

    const nextCanvasPoint = getCanvasPoint(
      nativeEvent.clientX,
      nativeEvent.clientY
    );

    editor.selection.transform.updateDrag(state.nodeDragSession, {
      delta: {
        x: roundDelta(nextCanvasPoint.x - state.dragCanvasPoint.x),
        y: roundDelta(nextCanvasPoint.y - state.dragCanvasPoint.y),
      },
      queueRefresh: true,
    });

    state.dragCanvasPoint = nextCanvasPoint;
  };

  const endNodeDrag = (cancel = false) => {
    if (!state.nodeDragSession) {
      return;
    }

    editor.selection.transform.endDrag(state.nodeDragSession, { cancel });
    state.nodeDragSession = null;
    state.dragCanvasPoint = null;
    chrome.setActiveCursorMode(null);
  };

  return {
    endNodeDrag,
    getCanvasPoint,
    getExternalNodeId,
    startNodeDrag,
    updateNodeDrag,
  };
};
