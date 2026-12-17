import type { Editor } from "@punchpress/engine";
import { onCanvasInterruption } from "@/editor-react/canvas-interruption";
import { getPointerDistancePx } from "@/editor-react/pointer-gesture";

interface PlacementSessionUpdate {
  altKey?: boolean;
  ctrlKey?: boolean;
  dragDistancePx: number;
  metaKey?: boolean;
  point: { x: number; y: number };
  preserveAspectRatio?: boolean;
  spaceKey?: boolean;
}

interface PlacementSessionLike {
  cancel: () => void;
  cancelOnEscape?: boolean;
  complete: (update: PlacementSessionUpdate) => void;
  preservePointerSamples?: boolean;
  settle?: () => void;
  suppressContextMenu?: boolean;
  update: (update: PlacementSessionUpdate) => void;
  updateBatch?: (updates: PlacementSessionUpdate[]) => void;
}

interface PlacementPointerEventLike {
  altKey?: boolean;
  ctrlKey?: boolean;
  clientX: number;
  clientY: number;
  currentTarget?: EventTarget | null;
  metaKey?: boolean;
  pointerId?: number;
  preventDefault: () => void;
  shiftKey?: boolean;
  stopPropagation: () => void;
}

const isPlacementSession = (value: unknown): value is PlacementSessionLike => {
  return (
    typeof value === "object" &&
    value !== null &&
    "update" in value &&
    typeof value.update === "function" &&
    "complete" in value &&
    typeof value.complete === "function" &&
    "cancel" in value &&
    typeof value.cancel === "function"
  );
};

const SETTLE_DELAY_MS = 60;

export const getPlacementSessionEventNames = (event: {
  pointerId?: number;
}) => {
  if (typeof event.pointerId === "number") {
    return {
      cancel: "pointercancel" as const,
      move: "pointermove" as const,
      up: "pointerup" as const,
    };
  }

  return {
    cancel: null,
    move: "mousemove" as const,
    up: "mouseup" as const,
  };
};

export const startCanvasToolPlacementSession = ({
  editor,
  event,
  getCanvasPoint,
  session,
}: {
  editor: Editor;
  event: PlacementPointerEventLike;
  getCanvasPoint: (
    clientX: number,
    clientY: number
  ) => { x: number; y: number };
  session: unknown;
}) => {
  if (!isPlacementSession(session)) {
    return false;
  }

  event.preventDefault();
  event.stopPropagation();

  const eventTarget = event.currentTarget;
  const eventNames = getPlacementSessionEventNames(event);

  if (
    eventTarget instanceof Element &&
    typeof event.pointerId === "number" &&
    "setPointerCapture" in eventTarget
  ) {
    eventTarget.setPointerCapture(event.pointerId);
  }

  const startClientPoint = {
    x: event.clientX,
    y: event.clientY,
  };
  const shouldCancelOnEscape =
    editor.tools.active === "shape" ||
    editor.tools.active === "comment" ||
    Boolean(session.cancelOnEscape);
  let pendingUpdates: PlacementSessionUpdate[] = [];
  let updateFrameId = 0;
  let settleTimerId = 0;

  const scheduleSettle = () => {
    if (!session.settle) {
      return;
    }

    window.clearTimeout(settleTimerId);
    settleTimerId = window.setTimeout(() => {
      settleTimerId = 0;
      flushPendingUpdates();
      session.settle?.();
    }, SETTLE_DELAY_MS);
  };

  const flushPendingUpdates = () => {
    updateFrameId = 0;

    if (pendingUpdates.length === 0) {
      return;
    }

    const nextUpdates = pendingUpdates;
    pendingUpdates = [];

    if (session.updateBatch && nextUpdates.length > 1) {
      session.updateBatch(nextUpdates);
    } else {
      for (const nextUpdate of nextUpdates) {
        session.update(nextUpdate);
      }
    }
  };

  const scheduleUpdate = (nextUpdate: PlacementSessionUpdate) => {
    if (session.preservePointerSamples) {
      pendingUpdates.push(nextUpdate);
    } else {
      pendingUpdates = [nextUpdate];
    }

    if (updateFrameId) {
      return;
    }

    updateFrameId = window.requestAnimationFrame(flushPendingUpdates);
  };

  const cleanup = () => {
    unsubscribe();
    window.removeEventListener(eventNames.move, handlePointerMove);
    window.removeEventListener(eventNames.up, handlePointerUp);

    if (eventNames.cancel) {
      window.removeEventListener(eventNames.cancel, handlePointerCancel);
    }

    if (shouldCancelOnEscape) {
      window.removeEventListener("keydown", handleKeyDown, true);
    }
    if (session.suppressContextMenu) {
      window.removeEventListener("contextmenu", preventContextMenu, true);
    }
    window.cancelAnimationFrame(updateFrameId);
    window.clearTimeout(settleTimerId);
    settleTimerId = 0;
    updateFrameId = 0;
    pendingUpdates = [];
  };

  const getDragDistancePx = (nextEvent: {
    clientX: number;
    clientY: number;
  }) => {
    return getPointerDistancePx(startClientPoint, {
      x: nextEvent.clientX,
      y: nextEvent.clientY,
    });
  };

  const getSessionUpdate = (
    moveEvent: MouseEvent | PointerEvent
  ): PlacementSessionUpdate => ({
    altKey: moveEvent.altKey,
    ctrlKey: moveEvent.ctrlKey,
    dragDistancePx: getDragDistancePx(moveEvent),
    metaKey: moveEvent.metaKey,
    point: getCanvasPoint(moveEvent.clientX, moveEvent.clientY),
    preserveAspectRatio: moveEvent.shiftKey,
    spaceKey:
      editor.getState().spacePressed ||
      ("code" in moveEvent && moveEvent.code === "Space") ||
      moveEvent.getModifierState?.("Space"),
  });

  const handlePointerMove = (moveEvent: MouseEvent | PointerEvent) => {
    const coalescedEvents =
      session.preservePointerSamples && "getCoalescedEvents" in moveEvent
        ? moveEvent.getCoalescedEvents?.() || []
        : [];
    const samples: Array<MouseEvent | PointerEvent> =
      coalescedEvents.length > 0 ? coalescedEvents : [moveEvent];
    const updates = samples.map(getSessionUpdate);
    scheduleSettle();

    if (session.preservePointerSamples) {
      if (session.updateBatch && updates.length > 1) {
        session.updateBatch(updates);
      } else {
        for (const update of updates) {
          session.update(update);
        }
      }
      return;
    }

    for (const update of updates) {
      scheduleUpdate(update);
    }
  };

  const handlePointerCancel = () => {
    cleanup();
    session.cancel();
  };

  const unsubscribe = onCanvasInterruption(handlePointerCancel);

  const handleKeyDown = (keyEvent: KeyboardEvent) => {
    if (!(shouldCancelOnEscape && keyEvent.key === "Escape")) {
      return;
    }

    keyEvent.preventDefault();
    keyEvent.stopPropagation();
    cleanup();
    session.cancel();
  };

  const handlePointerUp = (upEvent: MouseEvent | PointerEvent) => {
    flushPendingUpdates();
    cleanup();
    session.complete({
      altKey: upEvent.altKey,
      ctrlKey: upEvent.ctrlKey,
      dragDistancePx: getDragDistancePx(upEvent),
      metaKey: upEvent.metaKey,
      point: getCanvasPoint(upEvent.clientX, upEvent.clientY),
      preserveAspectRatio: upEvent.shiftKey,
      spaceKey:
        editor.getState().spacePressed ||
        ("code" in upEvent && upEvent.code === "Space") ||
        upEvent.getModifierState?.("Space"),
    });
    editor.nodes.notifyPlacementSurfaceApplied();
  };

  window.addEventListener(eventNames.move, handlePointerMove);
  window.addEventListener(eventNames.up, handlePointerUp);

  if (shouldCancelOnEscape) {
    window.addEventListener("keydown", handleKeyDown, true);
  }

  if (session.suppressContextMenu) {
    window.addEventListener("contextmenu", preventContextMenu, true);
  }

  if (eventNames.cancel) {
    window.addEventListener(eventNames.cancel, handlePointerCancel);
  }

  return true;
};

const preventContextMenu = (event: MouseEvent) => {
  event.preventDefault();
  event.stopPropagation();
};
