import type { Editor } from "@punchpress/engine";
import type { PointerEvent as ReactPointerEvent } from "react";
import { hasPointerMovedAtLeast } from "@/editor-react/pointer-gesture";
import { round } from "@/lib/math";
import { getCanvasClientPoint } from "./canvas-client-point";
import {
  attachCanvasGestureEvents,
  type GesturePointer,
} from "./canvas-gesture-events";

export const startArtboardLabelDrag = ({
  editor,
  event,
  nodeId,
}: {
  editor: Editor;
  event: ReactPointerEvent<HTMLButtonElement>;
  nodeId: string;
}) => {
  if (event.button !== 0) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  const wasSelected = editor.selection.isSelected(nodeId);
  const isAdditiveSelection = event.shiftKey;
  const shouldDuplicate = event.altKey;

  if (!isAdditiveSelection) {
    editor.selection.ensure(nodeId);
  }

  const startClientPoint = { x: event.clientX, y: event.clientY };
  const startCanvasPoint = getCanvasClientPoint(
    editor,
    event.clientX,
    event.clientY
  );
  let dragSession: ReturnType<typeof editor.selection.transform.beginDrag> =
    null;

  const handlePointerMove = (moveEvent: GesturePointer) => {
    if (!(
      dragSession ||
      hasPointerMovedAtLeast(
        startClientPoint,
        { x: moveEvent.clientX, y: moveEvent.clientY },
        "pointerDrag"
      )
    )) {
      return;
    }

    if (!dragSession) {
      if (isAdditiveSelection) {
        editor.selection.ensure(nodeId);
      }
      dragSession = editor.selection.transform.beginDrag({
        duplicate: shouldDuplicate,
        nodeId,
      });
    }

    if (!dragSession) {
      return;
    }

    const nextCanvasPoint = getCanvasClientPoint(
      editor,
      moveEvent.clientX,
      moveEvent.clientY
    );

    editor.selection.transform.updateDrag(dragSession, {
      lockAxis: moveEvent.shiftKey,
      offset: {
        x: round(nextCanvasPoint.x - startCanvasPoint.x, 2),
        y: round(nextCanvasPoint.y - startCanvasPoint.y, 2),
      },
      snap: !(moveEvent.metaKey || moveEvent.ctrlKey),
    });
  };

  const handlePointerEnd = (cancel = false) => {
    if (dragSession) {
      editor.selection.transform.endDrag(dragSession, { cancel });
      return;
    }

    if (cancel) {
      return;
    }

    if (isAdditiveSelection) {
      editor.selection.toggle(nodeId);
      return;
    }

    if (!wasSelected) {
      editor.selection.select(nodeId);
    }
  };

  attachCanvasGestureEvents({
    onCancel: () => handlePointerEnd(true),
    onFinish: () => handlePointerEnd(),
    onMove: handlePointerMove,
    pointerId: event.pointerId,
  });
};
