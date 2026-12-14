import type { Editor } from "@punchpress/engine";
import type { PointerEvent as ReactPointerEvent } from "react";
import { hasPointerMovedAtLeast } from "@/editor-react/pointer-gesture";
import { round } from "@/lib/math";
import { measurePerf, PERF_SPANS } from "@/performance/telemetry";
import { getCanvasClientPoint } from "../canvas-client-point";
import {
  attachCanvasGestureEvents,
  type GesturePointer,
} from "../canvas-gesture-events";

export const startCanvasNodeDragSession = ({
  editor,
  event,
  isSelectionTargetSelected,
  nodeId,
}: {
  editor: Editor;
  event: ReactPointerEvent<HTMLElement>;
  isSelectionTargetSelected: boolean;
  nodeId: string;
}) => {
  event.preventDefault();
  event.stopPropagation();
  const dragNodeId = editor.nodes.getSelectionTargetId(nodeId) || nodeId;
  const dragNodeIds =
    isSelectionTargetSelected && editor.selection.ids.length > 1
      ? [...editor.selection.ids]
      : undefined;
  const startClientPoint = { x: event.clientX, y: event.clientY };
  const startCanvasPoint = getCanvasClientPoint(
    editor,
    event.clientX,
    event.clientY
  );
  let dragSession: ReturnType<typeof editor.selection.transform.beginDrag> =
    null;
  let didMove = false;
  const beginDragSession = () => {
    dragSession ??= editor.selection.transform.beginDrag({
      duplicate: event.altKey,
      nodeId: dragNodeId,
      nodeIds: dragNodeIds,
    });

    return dragSession;
  };
  const prewarmFrameId = isSelectionTargetSelected
    ? window.requestAnimationFrame(() => {
        if (!didMove) {
          const nextDragSession = beginDragSession();

          if (nextDragSession) {
            editor.selection.transform.updateDrag(nextDragSession, {
              delta: { x: 0, y: 0 },
            });
          }
        }
      })
    : 0;

  const handlePointerMove = (moveEvent: GesturePointer) =>
    measurePerf(PERF_SPANS.pointerMoveHandle, () => {
      if (!(
        didMove ||
        hasPointerMovedAtLeast(
          startClientPoint,
          { x: moveEvent.clientX, y: moveEvent.clientY },
          "pointerDrag"
        )
      )) {
        return;
      }

      didMove = true;

      if (!beginDragSession()) {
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
    });

  const finishDrag = (cancel = false) =>
    measurePerf(PERF_SPANS.pointerUpHandle, () => {
      window.cancelAnimationFrame(prewarmFrameId);

      if (dragSession) {
        editor.selection.transform.endDrag(dragSession, {
          cancel: cancel || !didMove,
        });
      }
    });

  attachCanvasGestureEvents({
    onCancel: () => finishDrag(true),
    onFinish: () => finishDrag(),
    onMove: handlePointerMove,
    pointerId: event.pointerId,
  });
};
