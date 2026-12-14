import type { Editor } from "@punchpress/engine";
import type { PointerEvent as ReactPointerEvent } from "react";
import { PERF_SPANS } from "@/performance/telemetry";
import {
  getInteractionTimingStart,
  logInteractionCheckpoint,
  logInteractionNextPaint,
} from "../../../performance/interaction-timing-log";
import { openCanvasNodeEditingMode } from "../canvas-node-editing";
import { startCanvasToolPlacementSession } from "../canvas-tool-placement-session";
import {
  clearSelectionFromUnpaintedNodeHit,
  getCanvasInteractionNodeId,
  getCanvasPoint,
  handleNodeToolIdlePointerDown,
  recordPointerHandlerSpan,
  shouldDeferNodeToolIdleSelection,
  shouldDirectEnterPathEditing,
  shouldIgnoreCanvasNodePointerDown,
  shouldStartNodeDrag,
  startCanvasNodeDragSession,
} from "./node-interactions";

export const handleCanvasNodePointerDown = ({
  editor,
  event,
  nodeId,
}: {
  editor: Editor;
  event: ReactPointerEvent<HTMLButtonElement>;
  nodeId: string;
}) => {
  const { activeTool, spacePressed } = editor.getState();
  const pointerHandleStartedAt = performance.now();

  try {
    const timingStartedAt = getInteractionTimingStart();

    if (
      shouldIgnoreCanvasNodePointerDown({
        activeTool,
        event,
        spacePressed,
      })
    ) {
      return;
    }

    if (event.detail >= 2) {
      event.preventDefault();
      event.stopPropagation();
      const interactionNodeId = getCanvasInteractionNodeId(
        editor,
        activeTool,
        nodeId,
        event
      );

      openCanvasNodeEditingMode(editor, interactionNodeId, {
        clientPoint: {
          x: event.clientX,
          y: event.clientY,
        },
      });
      return;
    }

    if (shouldDeferNodeToolIdleSelection(editor, activeTool)) {
      handleNodeToolIdlePointerDown({
        activeTool,
        editor,
        event,
        nodeId,
        spacePressed,
      });
      return;
    }

    const interactionNodeId = getCanvasInteractionNodeId(
      editor,
      activeTool,
      nodeId,
      event
    );
    const node = interactionNodeId ? editor.nodes.get(interactionNodeId) : null;

    if (!(interactionNodeId && node)) {
      clearSelectionFromUnpaintedNodeHit({
        activeTool,
        editor,
        event,
      });
      logInteractionCheckpoint(
        "canvas.nodePointerDown.unpaintedClear",
        timingStartedAt,
        {
          nodeId,
          selectedNodeCount: editor.selection.ids.length,
        }
      );
      logInteractionNextPaint(
        "canvas.nodePointerDown.unpaintedClear",
        timingStartedAt,
        () => ({
          selectedNodeCount: editor.selection.ids.length,
        })
      );
      return;
    }

    if (
      shouldDirectEnterPathEditing({
        editor,
        event,
        nodeId: interactionNodeId,
      })
    ) {
      event.preventDefault();
      event.stopPropagation();
      editor.tools.pathEditing.start(interactionNodeId);
      return;
    }

    const nodeEditCapabilities =
      editor.nodes.getEditCapabilities(interactionNodeId);
    const canDragWithActiveTool =
      activeTool === "pointer" ||
      Boolean(
        activeTool === "node" &&
        editor.tools.pathEditing.isActive(interactionNodeId) &&
        nodeEditCapabilities?.pathEditingOverlayMode === "keep-transform"
      );
    const interactionSelectionTargetNodeId =
      editor.nodes.getSelectionTargetId(interactionNodeId) || interactionNodeId;
    const isInteractionSelectionTargetSelected = editor.selection.isSelected(
      interactionSelectionTargetNodeId
    );
    const shouldStartDragging = shouldStartNodeDrag({
      editor,
      event,
      isSelectionTargetSelected: isInteractionSelectionTargetSelected,
      node,
      nodeEditCapabilities,
    });

    const placementSession = editor.tools.dispatchNodePointerDown({
      event,
      node,
      point: getCanvasPoint(editor, event.clientX, event.clientY),
    });

    if (
      startCanvasToolPlacementSession({
        editor,
        event,
        getCanvasPoint: (clientX: number, clientY: number) =>
          getCanvasPoint(editor, clientX, clientY),
        session: placementSession,
      })
    ) {
      return;
    }

    if (!canDragWithActiveTool) {
      return;
    }

    if (shouldStartDragging) {
      startCanvasNodeDragSession({
        editor,
        event,
        isSelectionTargetSelected: isInteractionSelectionTargetSelected,
        nodeId: interactionNodeId,
      });
    }
  } finally {
    recordPointerHandlerSpan(
      PERF_SPANS.pointerDownHandle,
      pointerHandleStartedAt
    );
  }
};
