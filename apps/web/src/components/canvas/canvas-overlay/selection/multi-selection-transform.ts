import type { Editor } from "@punchpress/engine";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  attachCanvasGestureEvents,
  type GesturePointer,
} from "../../canvas-gesture-events";
import { canStartSelectionInteraction } from "../canvas-overlay-interactions";
import type { TransformCorner } from "../transform-cursor-angle";
import {
  getAngleFromCenter,
  getRectCenter,
  getRotateCursorForCorner,
  getSelectionCanvasPoint,
  getSelectionClientPoint,
  normalizeAngleDelta,
} from "./selection-foreground-math";
import { CORNERS } from "./selection-handle-styles";

export const startMultiSelectionResize = ({
  corner,
  editor,
  event,
  handleElements,
  isResizable,
  nodeIds,
  setActiveResizeCorner,
}: {
  corner: TransformCorner;
  editor: Editor;
  event: ReactPointerEvent<HTMLButtonElement>;
  handleElements: Record<TransformCorner, HTMLButtonElement | null>;
  isResizable: boolean;
  nodeIds: string[];
  setActiveResizeCorner: (corner: TransformCorner | null) => void;
}) => {
  if (!canStartSelectionInteraction(editor, event, isResizable)) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  const oppositeCorner = CORNERS.find((currentCorner) => {
    return (
      currentCorner !== corner &&
      currentCorner.startsWith(corner.startsWith("n") ? "s" : "n") &&
      currentCorner.endsWith(corner.endsWith("e") ? "w" : "e")
    );
  });
  const anchorElement = oppositeCorner ? handleElements[oppositeCorner] : null;
  const anchorRect = anchorElement?.getBoundingClientRect?.();
  const pointer = getSelectionClientPoint(event);

  if (!(anchorRect && pointer)) {
    return;
  }

  const anchorClient = getRectCenter(anchorRect);
  const anchorCanvas = getSelectionCanvasPoint(
    editor,
    anchorClient.x,
    anchorClient.y
  );

  if (!anchorCanvas) {
    return;
  }

  const pointerCanvas =
    getSelectionCanvasPoint(editor, pointer.x, pointer.y) ?? undefined;
  const resizeSession = editor.selection.transform.beginResize({
    anchorCanvas,
    nodeIds,
    pointerCanvas,
  });

  if (!resizeSession) {
    return;
  }

  setActiveResizeCorner(corner);
  editor.selection.setHoveringSuppressed(true);
  const historyMark = editor.history.mark("resize selection");

  const handlePointerMove = (moveEvent: GesturePointer) => {
    const pointCanvas = getSelectionCanvasPoint(
      editor,
      moveEvent.clientX,
      moveEvent.clientY
    );

    if (!pointCanvas) {
      return;
    }

    editor.selection.transform.updateResize(resizeSession, {
      fromCenter: moveEvent.altKey,
      pointCanvas,
    });
  };

  const finishResize = (cancel: boolean) => {
    setActiveResizeCorner(null);
    editor.selection.setHoveringSuppressed(false);
    if (cancel) {
      editor.history.cancelGesture(historyMark);
    } else {
      void editor.selection.transform.commitResize(resizeSession);
      editor.history.commit(historyMark);
    }
  };

  attachCanvasGestureEvents({
    onCancel: () => finishResize(true),
    onFinish: () => finishResize(false),
    onMove: handlePointerMove,
    pointerId: event.pointerId,
  });
};

export const startMultiSelectionRotate = ({
  corner,
  editor,
  event,
  isRotatable,
  nodeIds,
  overlayRect,
  overlayRotationDegrees,
  setActiveRotateCursor,
}: {
  corner: TransformCorner;
  editor: Editor;
  event: ReactPointerEvent<HTMLDivElement>;
  isRotatable: boolean;
  nodeIds: string[];
  overlayRect: { height: number; left: number; top: number; width: number };
  overlayRotationDegrees: number;
  setActiveRotateCursor: (cursor: string | null) => void;
}) => {
  if (!canStartSelectionInteraction(editor, event, isRotatable)) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  const center = {
    x: overlayRect.left + overlayRect.width / 2,
    y: overlayRect.top + overlayRect.height / 2,
  };
  const startPoint = getSelectionClientPoint(event);
  const rotateSession = editor.selection.transform.beginRotate({ nodeIds });

  if (!(startPoint && rotateSession)) {
    return;
  }

  const historyMark = editor.history.mark("rotate selection");
  setActiveRotateCursor(
    getRotateCursorForCorner(corner, overlayRotationDegrees)
  );
  editor.selection.setHoveringSuppressed(true);
  editor.selection.transform.beginRotationInteraction();

  let previousAngle = getAngleFromCenter(center, startPoint);
  let totalRotation = 0;

  const handlePointerMove = (moveEvent: GesturePointer) => {
    const point = getSelectionClientPoint(moveEvent);

    if (!point) {
      return;
    }

    const nextAngle = getAngleFromCenter(center, point);
    totalRotation += normalizeAngleDelta(nextAngle - previousAngle);
    previousAngle = nextAngle;
    setActiveRotateCursor(
      getRotateCursorForCorner(corner, overlayRotationDegrees + totalRotation)
    );

    editor.selection.transform.updateRotate(rotateSession, {
      deltaRotation: totalRotation,
      snapAngle: moveEvent.shiftKey,
    });
  };

  const finishRotation = (cancel: boolean) => {
    editor.selection.transform.endRotationInteraction();
    setActiveRotateCursor(null);
    editor.selection.setHoveringSuppressed(false);
    if (cancel) {
      editor.history.cancelGesture(historyMark);
    } else {
      editor.selection.transform.commitRotate(rotateSession);
      editor.history.commit(historyMark);
    }
  };

  attachCanvasGestureEvents({
    onCancel: () => finishRotation(true),
    onFinish: () => finishRotation(false),
    onMove: handlePointerMove,
    pointerId: event.pointerId,
  });
};
