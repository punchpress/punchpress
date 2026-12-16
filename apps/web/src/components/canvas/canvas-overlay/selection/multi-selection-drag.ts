import type { Editor } from "@punchpress/engine";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { hasPointerMovedAtLeast } from "@/editor-react/pointer-gesture";
import {
  attachCanvasGestureEvents,
  type GesturePointer,
} from "../../canvas-gesture-events";
import { drillIntoGroupSelection } from "../../canvas-group-drill-in";
import { openCanvasNodeEditingMode } from "../../canvas-node-editing";
import { canStartSelectionInteraction } from "../canvas-overlay-interactions";
import {
  getCanvasDeepLeafNodeIdAtPoint,
  getCanvasVectorChildPathNodeIdAtPoint,
} from "../vector-path/canvas-node-hit-target";
import { getSelectionCanvasPoint } from "./selection-foreground-math";

const hasSameNodeIds = (
  left: readonly string[] = [],
  right: readonly string[] = []
) => {
  if (left.length !== right.length) {
    return false;
  }

  if (left === right) {
    return true;
  }

  if (left.length <= 4) {
    return left.every((nodeId) => right.includes(nodeId));
  }

  const rightSet = new Set(right);

  return left.every((nodeId) => rightSet.has(nodeId));
};

export const getMultiSelectionResizePreviewBounds = (
  editor: Editor,
  frame: ReturnType<Editor["nodes"]["getSelectionTransformFrame"]>,
  nodeIds: readonly string[]
) => {
  const preview = editor.selection.preview.drag;
  const resize = preview?.resize;

  if (!(frame?.bounds && resize && hasSameNodeIds(preview.nodeIds, nodeIds))) {
    return null;
  }

  const scale =
    typeof resize.scale === "number" && Number.isFinite(resize.scale)
      ? resize.scale
      : 1;
  const anchor = resize.anchorCanvas;

  if (!anchor) {
    return null;
  }

  const minX = anchor.x + (frame.bounds.minX - anchor.x) * scale;
  const minY = anchor.y + (frame.bounds.minY - anchor.y) * scale;
  const width = Math.max(1, frame.bounds.width * scale);
  const height = Math.max(1, frame.bounds.height * scale);

  return {
    height,
    maxX: minX + width,
    maxY: minY + height,
    minX,
    minY,
    width,
  };
};

export const getMultiSelectionRotatePreviewDelta = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  const preview = editor.selection.preview.drag;
  const rotate = preview?.rotate;

  if (!(rotate && hasSameNodeIds(preview.nodeIds, nodeIds))) {
    return 0;
  }

  return typeof rotate.deltaRotation === "number" &&
    Number.isFinite(rotate.deltaRotation)
    ? rotate.deltaRotation
    : 0;
};

export const startMultiSelectionDrag = ({
  editor,
  event,
  isDraggable,
  nodeIds,
}: {
  editor: Editor;
  event: ReactPointerEvent<HTMLDivElement>;
  isDraggable: boolean;
  nodeIds: string[];
}) => {
  if (!canStartSelectionInteraction(editor, event, isDraggable)) {
    return;
  }

  const startCanvasPoint = getSelectionCanvasPoint(
    editor,
    event.clientX,
    event.clientY
  );

  const startClientPoint = {
    x: event.clientX,
    y: event.clientY,
  };
  event.preventDefault();
  event.stopPropagation();

  if (!startCanvasPoint) {
    return;
  }

  let dragSession: ReturnType<typeof editor.selection.transform.beginDrag> =
    null;
  let didMove = false;
  const beginDragSession = () => {
    dragSession ??= editor.selection.transform.beginDrag({
      duplicate: event.altKey,
      nodeIds,
    });

    return dragSession;
  };
  const prewarmFrameId = window.requestAnimationFrame(() => {
    if (!didMove) {
      const nextDragSession = beginDragSession();

      if (nextDragSession) {
        editor.selection.transform.updateDrag(nextDragSession, {
          delta: { x: 0, y: 0 },
        });
      }
    }
  });

  const handlePointerMove = (moveEvent: GesturePointer) => {
    if (!(
      didMove ||
      hasPointerMovedAtLeast(
        startClientPoint,
        { x: moveEvent.clientX, y: moveEvent.clientY },
        "selectionDrag"
      )
    )) {
      return;
    }

    didMove = true;

    if (!beginDragSession()) {
      return;
    }

    const nextCanvasPoint = getSelectionCanvasPoint(
      editor,
      moveEvent.clientX,
      moveEvent.clientY
    );

    if (!nextCanvasPoint) {
      return;
    }

    editor.selection.transform.updateDrag(dragSession, {
      lockAxis: moveEvent.shiftKey,
      offset: {
        x: nextCanvasPoint.x - startCanvasPoint.x,
        y: nextCanvasPoint.y - startCanvasPoint.y,
      },
      snap: !(moveEvent.metaKey || moveEvent.ctrlKey),
    });
  };

  const finishDrag = (cancel = false) => {
    window.cancelAnimationFrame(prewarmFrameId);

    if (dragSession) {
      editor.selection.transform.endDrag(dragSession, {
        cancel: cancel || !didMove,
      });
    }

    if (!(cancel || didMove)) {
      editor.selection.clickInside(startCanvasPoint, {
        shiftKey: event.shiftKey,
      });
    }
  };

  attachCanvasGestureEvents({
    onCancel: () => finishDrag(true),
    onFinish: () => finishDrag(),
    onMove: handlePointerMove,
    pointerId: event.pointerId,
  });
};

export const handleMultiSelectionDoubleClick = ({
  editor,
  event,
  selectedGroupNodeId,
}: {
  editor: Editor;
  event: ReactMouseEvent<HTMLDivElement>;
  selectedGroupNodeId: string | null;
}) => {
  if (!selectedGroupNodeId) {
    return;
  }

  const directChildNodeId = getCanvasVectorChildPathNodeIdAtPoint(
    editor,
    selectedGroupNodeId,
    event.clientX,
    event.clientY
  );
  const targetNodeId =
    directChildNodeId ||
    getCanvasDeepLeafNodeIdAtPoint(editor, event.clientX, event.clientY);

  if (!(
    targetNodeId &&
    editor.nodes.isDescendantOf(targetNodeId, selectedGroupNodeId)
  )) {
    return;
  }

  if (
    openCanvasNodeEditingMode(editor, targetNodeId, {
      clientPoint: {
        x: event.clientX,
        y: event.clientY,
      },
    })
  ) {
    event.preventDefault();
    event.stopPropagation();
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  drillIntoGroupSelection(editor, targetNodeId);
};
