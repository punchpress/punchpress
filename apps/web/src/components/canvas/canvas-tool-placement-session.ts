import { getPointerDistancePx } from "@punchpress/engine";

interface PlacementSessionUpdate {
  altKey?: boolean;
  dragDistancePx: number;
  metaKey?: boolean;
  point: unknown;
  preserveAspectRatio?: boolean;
  spaceKey?: boolean;
}

const SETTLE_DELAY_MS = 60;

export const getPlacementSessionEventNames = (event) => {
  if (typeof event.pointerId === "number") {
    return {
      cancel: "pointercancel",
      move: "pointermove",
      up: "pointerup",
    };
  }

  return {
    cancel: null,
    move: "mousemove",
    up: "mouseup",
  };
};

export const startCanvasToolPlacementSession = ({
  editor,
  event,
  getCanvasPoint,
  session,
}) => {
  if (!session) {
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
    editor.activeTool === "shape" ||
    editor.activeTool === "comment" ||
    Boolean(session.cancelOnEscape);
  let pendingUpdates: PlacementSessionUpdate[] = [];
  let updateFrameId = 0;
  let settleTimerId = 0;

  // A resting pointer lets smoothed brush strokes catch up to the cursor.
  const scheduleSettle = () => {
    if (!session.settle) {
      return;
    }

    window.clearTimeout(settleTimerId);
    settleTimerId = window.setTimeout(() => {
      settleTimerId = 0;
      flushPendingUpdates();
      session.settle();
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

  const scheduleUpdate = (nextUpdate) => {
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

  const getDragDistancePx = (nextEvent) => {
    return getPointerDistancePx(startClientPoint, {
      x: nextEvent.clientX,
      y: nextEvent.clientY,
    });
  };

  const getSessionUpdate = (moveEvent) => ({
    altKey: moveEvent.altKey,
    dragDistancePx: getDragDistancePx(moveEvent),
    metaKey: moveEvent.metaKey,
    point: getCanvasPoint(moveEvent.clientX, moveEvent.clientY),
    preserveAspectRatio: moveEvent.shiftKey,
    spaceKey:
      editor.getState().spacePressed ||
      moveEvent.code === "Space" ||
      moveEvent.getModifierState?.("Space"),
  });

  const handlePointerMove = (moveEvent) => {
    const coalescedEvents = session.preservePointerSamples
      ? moveEvent.getCoalescedEvents?.() || []
      : [];
    const samples = coalescedEvents.length > 0 ? coalescedEvents : [moveEvent];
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

  const handleKeyDown = (keyEvent) => {
    if (!(shouldCancelOnEscape && keyEvent.key === "Escape")) {
      return;
    }

    keyEvent.preventDefault();
    keyEvent.stopPropagation();
    cleanup();
    session.cancel();
  };

  const handlePointerUp = (upEvent) => {
    flushPendingUpdates();
    cleanup();
    session.complete({
      altKey: upEvent.altKey,
      dragDistancePx: getDragDistancePx(upEvent),
      metaKey: upEvent.metaKey,
      point: getCanvasPoint(upEvent.clientX, upEvent.clientY),
      preserveAspectRatio: upEvent.shiftKey,
      spaceKey:
        editor.getState().spacePressed ||
        upEvent.code === "Space" ||
        upEvent.getModifierState?.("Space"),
    });
    editor.notifyPlacementSurfaceApplied();
  };

  window.addEventListener(eventNames.move, handlePointerMove);
  window.addEventListener(eventNames.up, handlePointerUp);

  if (shouldCancelOnEscape) {
    window.addEventListener("keydown", handleKeyDown, true);
  }

  // Ctrl-based gestures (brush resize) would otherwise open the macOS
  // Ctrl-click context menu mid-drag.
  if (session.suppressContextMenu) {
    window.addEventListener("contextmenu", preventContextMenu, true);
  }

  if (eventNames.cancel) {
    window.addEventListener(eventNames.cancel, handlePointerCancel);
  }

  return true;
};

const preventContextMenu = (event) => {
  event.preventDefault();
  event.stopPropagation();
};
