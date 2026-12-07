export interface GesturePointer {
  altKey: boolean;
  clientX: number;
  clientY: number;
  ctrlKey: boolean;
  metaKey: boolean;
  pointerId: number;
  shiftKey: boolean;
}

interface GestureCallbacks {
  onCancel?: () => void;
  onFinish: (event: PointerEvent) => void;
  onMove: (event: GesturePointer) => void;
  pointerId: number;
}

const MODIFIER_KEYS = new Set(["Alt", "Control", "Meta", "Shift"]);

/**
 * Tracks one pointer gesture. Pressing or releasing a modifier re-sends the
 * last pointer position so transforms react without waiting for a mouse move.
 */
export const attachCanvasGestureEvents = ({
  onCancel,
  onFinish,
  onMove,
  pointerId,
}: GestureCallbacks) => {
  let lastPointer: GesturePointer | null = null;

  const cleanup = () => {
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerup", handlePointerUp);
    window.removeEventListener("pointercancel", handlePointerCancel);
    window.removeEventListener("keydown", handleKeyDown, true);
    window.removeEventListener("keyup", handleModifierChange, true);
  };
  const handlePointerMove = (event: PointerEvent) => {
    if (event.pointerId === pointerId) {
      lastPointer = event;
      onMove(event);
    }
  };
  const handlePointerUp = (event: PointerEvent) => {
    if (event.pointerId === pointerId) {
      cleanup();
      onFinish(event);
    }
  };
  const handlePointerCancel = (event: PointerEvent) => {
    if (event.pointerId === pointerId) {
      cleanup();
      onCancel?.();
    }
  };
  const handleModifierChange = (event: KeyboardEvent) => {
    if (!(lastPointer && MODIFIER_KEYS.has(event.key))) {
      return;
    }

    lastPointer = {
      altKey: event.altKey,
      clientX: lastPointer.clientX,
      clientY: lastPointer.clientY,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      pointerId,
      shiftKey: event.shiftKey,
    };
    onMove(lastPointer);
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cleanup();
      onCancel?.();
      return;
    }

    handleModifierChange(event);
  };

  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handlePointerUp);
  window.addEventListener("pointercancel", handlePointerCancel);
  window.addEventListener("keydown", handleKeyDown, true);
  window.addEventListener("keyup", handleModifierChange, true);
};
