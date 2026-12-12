import type { Editor } from "../editor";

export interface PointerPoint {
  x: number;
  y: number;
}

// The person's pointer in world coordinates, null off the canvas. It changes
// every pointermove, so it lives outside the session store.
export const setPointer = (editor: Editor, point: PointerPoint | null) => {
  const current = editor.pointerPoint;

  if (
    current === point ||
    (current && point && current.x === point.x && current.y === point.y)
  ) {
    return;
  }

  editor.pointerPoint = point ? { x: point.x, y: point.y } : null;

  for (const listener of editor.pointerListeners) {
    listener();
  }
};

export const subscribePointer = (editor: Editor, listener: () => void) => {
  editor.pointerListeners.add(listener);

  return () => {
    editor.pointerListeners.delete(listener);
  };
};
