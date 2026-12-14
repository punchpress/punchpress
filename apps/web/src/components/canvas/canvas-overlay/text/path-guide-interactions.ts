import type { Editor } from "@punchpress/engine";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  getActiveTextPathHandleCursorToken,
  setActiveCanvasCursorToken,
} from "../../canvas-cursor-policy";
import {
  attachCanvasGestureEvents,
  type GesturePointer,
} from "../../canvas-gesture-events";
import {
  getTextPathCanvasPoint,
  isVerticalWarpHandle,
  type TextPathGuideData,
  type TextPathGuideHandle,
} from "./path-handle-math";

const SPRING_MAX_OFFSET = 5;
const SPRING_DAMPING = 0.15;

export interface SpringState {
  dx: number;
  dy: number;
  key: string;
}

export const startTextPathHandleInteraction = ({
  cursorToken,
  editor,
  event,
  guide,
  handle,
  localXAxisUnit,
  localYAxisUnit,
  nodeId,
  setSpringState,
}: {
  cursorToken: string | null;
  editor: Editor;
  event: ReactPointerEvent<HTMLButtonElement>;
  guide: TextPathGuideData;
  handle: TextPathGuideHandle;
  localXAxisUnit: { x: number; y: number } | null;
  localYAxisUnit: { x: number; y: number } | null;
  nodeId: string;
  setSpringState: (state: SpringState | null) => void;
}) => {
  event.preventDefault();
  event.stopPropagation();

  const session = editor.selection.transform.beginTextPathEdit({
    mode: handle.role as NonNullable<
      Parameters<Editor["selection"]["transform"]["beginTextPathEdit"]>[0]
    >["mode"],
    nodeId,
    pointerCanvas: getTextPathCanvasPoint(editor, event.clientX, event.clientY),
  });

  if (!session) {
    return;
  }

  const startClientX = event.clientX;
  const startClientY = event.clientY;
  const historyMark = editor.history.mark(
    guide.kind === "circle" && handle.role === "position"
      ? "move text on path"
      : "adjust text warp"
  );

  editor.selection.transform.beginTextPathPositioningInteraction();
  setActiveCanvasCursorToken(
    editor.hostRef,
    getActiveTextPathHandleCursorToken(handle.role) || cursorToken
  );

  const handlePointerMove = (moveEvent: GesturePointer) => {
    editor.selection.transform.updateTextPathEdit(session, {
      pointerCanvas: getTextPathCanvasPoint(
        editor,
        moveEvent.clientX,
        moveEvent.clientY
      ),
      shiftKey: moveEvent.shiftKey,
    });

    const springDisabled =
      guide.kind === "circle" ||
      (guide.kind === "wave" && handle.role === "amplitude") ||
      (guide.kind === "arch" && handle.role === "bend");

    if (!springDisabled) {
      const springAxis = isVerticalWarpHandle(handle)
        ? localYAxisUnit
        : localXAxisUnit;
      const pointerDelta = {
        x: moveEvent.clientX - startClientX,
        y: moveEvent.clientY - startClientY,
      };
      const raw = springAxis
        ? pointerDelta.x * springAxis.x + pointerDelta.y * springAxis.y
        : 0;
      const clamped = Math.max(
        -SPRING_MAX_OFFSET,
        Math.min(SPRING_MAX_OFFSET, raw * SPRING_DAMPING)
      );

      setSpringState({
        dx: (springAxis?.x || 0) * clamped,
        dy: (springAxis?.y || 0) * clamped,
        key: handle.key,
      });
    }
  };

  const finishEdit = (cancel: boolean) => {
    editor.selection.transform.endTextPathPositioningInteraction();
    setActiveCanvasCursorToken(editor.hostRef, null);
    if (cancel) {
      editor.history.cancelGesture(historyMark);
    } else {
      editor.history.commit(historyMark);
    }
    setSpringState(null);
  };

  attachCanvasGestureEvents({
    onCancel: () => finishEdit(true),
    onFinish: () => finishEdit(false),
    onMove: handlePointerMove,
    pointerId: event.pointerId,
  });
};
