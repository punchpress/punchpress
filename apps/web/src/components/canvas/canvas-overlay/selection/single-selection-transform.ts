import type { Editor } from "@punchpress/engine";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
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
  type ResizeEdge,
  type ResizeHandle,
  type ScreenPoint,
} from "./selection-foreground-math";

const resizeDirection: Record<TransformCorner, readonly [number, number]> = {
  ne: [1, -1],
  nw: [-1, -1],
  se: [1, 1],
  sw: [-1, 1],
};

const oppositeResizeHandle: Record<ResizeHandle, ResizeHandle> = {
  e: "w",
  n: "s",
  ne: "sw",
  nw: "se",
  s: "n",
  se: "nw",
  sw: "ne",
  w: "e",
};

const isResizeCorner = (handle: ResizeHandle): handle is TransformCorner =>
  handle.length === 2;

const getResizeSession = (
  editor: Editor,
  handleElements: RefObject<Record<TransformCorner, HTMLButtonElement | null>>,
  edgeElements: RefObject<Record<ResizeEdge, HTMLElement | null>>,
  handle: ResizeHandle,
  pointer: ScreenPoint | null,
  nodeId: string,
  useShapeBoxResize: boolean
) => {
  const oppositeHandle = oppositeResizeHandle[handle];
  const anchorElement: HTMLElement | null = isResizeCorner(oppositeHandle)
    ? handleElements.current[oppositeHandle]
    : edgeElements.current[oppositeHandle];
  const anchorRect = anchorElement?.getBoundingClientRect?.();
  const resolvedAnchorClient = anchorRect ? getRectCenter(anchorRect) : null;
  const direction = isResizeCorner(handle)
    ? resizeDirection[handle]
    : undefined;

  if (!(resolvedAnchorClient && pointer)) {
    return null;
  }
  const resolvedAnchorCanvas = getSelectionCanvasPoint(
    editor,
    resolvedAnchorClient.x,
    resolvedAnchorClient.y
  );
  const pointerCanvas = getSelectionCanvasPoint(editor, pointer.x, pointer.y);

  if (!(resolvedAnchorCanvas && pointerCanvas)) {
    return null;
  }

  return editor.selection.transform.beginResize({
    anchorCanvas: resolvedAnchorCanvas,
    ...(useShapeBoxResize ? { handle } : { direction }),
    nodeId,
    pointerCanvas,
  });
};

export const startSingleSelectionResize = ({
  edgeElementsRef,
  editor,
  event,
  handle,
  handleElementsRef,
  nodeId,
  resizeEnabled,
  setActiveResizeCorner,
  usesBoxResize,
}: {
  edgeElementsRef: RefObject<Record<ResizeEdge, HTMLElement | null>>;
  editor: Editor;
  event: ReactPointerEvent<HTMLElement>;
  handle: ResizeHandle;
  handleElementsRef: RefObject<
    Record<TransformCorner, HTMLButtonElement | null>
  >;
  nodeId: string;
  resizeEnabled: boolean;
  setActiveResizeCorner: (corner: TransformCorner | null) => void;
  usesBoxResize: boolean;
}) => {
  if (!canStartSelectionInteraction(editor, event, resizeEnabled)) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  const pointer = getSelectionClientPoint(event);
  const resizeSession = getResizeSession(
    editor,
    handleElementsRef,
    edgeElementsRef,
    handle,
    pointer,
    nodeId,
    usesBoxResize
  );

  if (!resizeSession) {
    return;
  }

  setActiveResizeCorner(isResizeCorner(handle) ? handle : null);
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
      preserveAspectRatio: moveEvent.shiftKey,
      preview: usesBoxResize,
      snap: !(moveEvent.metaKey || moveEvent.ctrlKey),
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

export const startSingleSelectionRotate = ({
  corner,
  editor,
  event,
  isRotatable,
  nodeId,
  overlayRect,
  overlayRotationDegrees,
  setActiveRotateCursor,
}: {
  corner: TransformCorner;
  editor: Editor;
  event: ReactPointerEvent<HTMLDivElement>;
  isRotatable: boolean;
  nodeId: string;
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
  const rotateSession = editor.selection.transform.beginRotate({ nodeId });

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
