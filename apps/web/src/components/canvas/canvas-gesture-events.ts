import { onCanvasInterruption } from "@/editor-react/canvas-interruption";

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

export const attachCanvasGestureEvents = ({
  onCancel,
  onFinish,
  onMove,
  pointerId,
}: GestureCallbacks) => {
  let lastPointer: GesturePointer | null = null;

  const cleanup = () => {
    unsubscribe();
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
  const cancel = () => {
    cleanup();
    onCancel?.();
  };
  const handlePointerCancel = (event: PointerEvent) => {
    if (event.pointerId === pointerId) {
      cancel();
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
      cancel();
      return;
    }

    handleModifierChange(event);
  };

  const unsubscribe = onCanvasInterruption(cancel);
  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handlePointerUp);
  window.addEventListener("pointercancel", handlePointerCancel);
  window.addEventListener("keydown", handleKeyDown, true);
  window.addEventListener("keyup", handleModifierChange, true);
};
