import type { Editor } from "@punchpress/engine";
import type { PointerEvent as ReactPointerEvent } from "react";
import { hasPointerMovedAtLeast } from "@/editor-react/pointer-gesture";
import {
  attachCanvasGestureEvents,
  type GesturePointer,
} from "../../canvas-gesture-events";
import { openCanvasNodeEditingMode } from "../../canvas-node-editing";
import { canStartSelectionInteraction } from "../canvas-overlay-interactions";
import { getSelectionCanvasPoint } from "./selection-foreground-math";

export const startSingleSelectionDrag = ({
  editor,
  event,
  isArtboardNode,
  isDraggable,
  nodeId,
}: {
  editor: Editor;
  event: ReactPointerEvent<HTMLDivElement>;
  isArtboardNode: boolean;
  isDraggable: boolean;
  nodeId: string;
}) => {
  if (!canStartSelectionInteraction(editor, event, isDraggable)) {
    return;
  }

  if (isArtboardNode && editor.tools.active === "pointer") {
    return;
  }

  const startCanvasPoint = getSelectionCanvasPoint(
    editor,
    event.clientX,
    event.clientY
  );
  if (!startCanvasPoint) {
    return;
  }

  if (
    editor.selection.getPressIntent(startCanvasPoint) === "exit-path-editing"
  ) {
    event.preventDefault();
    event.stopPropagation();

    if (editor.tools.active === "node") {
      editor.tools.setActive("pointer");
      return;
    }

    editor.tools.pathEditing.stop();
    return;
  }

  if (event.detail >= 2) {
    event.preventDefault();
    event.stopPropagation();
    openCanvasNodeEditingMode(editor, nodeId, {
      clientPoint: {
        x: event.clientX,
        y: event.clientY,
      },
    });
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  const startClientPoint = {
    x: event.clientX,
    y: event.clientY,
  };
  let dragSession: ReturnType<typeof editor.selection.transform.beginDrag> =
    null;
  let didMove = false;
  const beginDragSession = () => {
    dragSession ??= editor.selection.transform.beginDrag({
      duplicate: event.altKey,
      nodeId,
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

    if (!(beginDragSession() && startCanvasPoint)) {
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
