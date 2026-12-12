import { type Editor, round } from "@punchpress/engine";
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useRef,
} from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useTargetEvent } from "../../platform/use-target-event";
import { getCanvasClientPoint } from "./canvas-client-point";

const MODIFIER_KEYS = new Set(["Alt", "Shift"]);

interface Modifiers {
  altKey: boolean;
  shiftKey: boolean;
}

// An open Polygonal or Magnetic Lasso path follows the pointer with no
// button down, and re-tracks when Alt or Shift changes under a still pointer
// (releasing Alt closes a freehand path continued with straight segments).
export const useCanvasLassoTracking = () => {
  const editor = useEditor();
  const activeTool = useEditorValue((_, state) => state.activeTool);
  const lastClientPointRef = useRef<{ x: number; y: number } | null>(null);

  const isLassoTool = activeTool === "lasso";

  if (!isLassoTool) {
    lastClientPointRef.current = null;
  }

  const handleModifierChange = (event: KeyboardEvent) => {
    if (lastClientPointRef.current && MODIFIER_KEYS.has(event.key)) {
      dispatchLassoTracking(editor, lastClientPointRef.current, event);
    }
  };

  useTargetEvent(isLassoTool ? window : null, "keydown", handleModifierChange);
  useTargetEvent(isLassoTool ? window : null, "keyup", handleModifierChange);

  return useCallback(
    (event: ReactPointerEvent) => {
      if (activeTool !== "lasso") {
        return;
      }

      // Recorded during drags too, so an Alt release right after a drag
      // closes at the pointer, not where it was before the drag.
      lastClientPointRef.current = { x: event.clientX, y: event.clientY };

      if (event.buttons === 0) {
        dispatchLassoTracking(editor, lastClientPointRef.current, event);
      }
    },
    [activeTool, editor]
  );
};

const dispatchLassoTracking = (
  editor: Editor,
  clientPoint: { x: number; y: number },
  { altKey, shiftKey }: Modifiers
) => {
  const point = getCanvasClientPoint(editor, clientPoint.x, clientPoint.y);

  editor.dispatchCanvasPointerMove({
    event: { altKey, shiftKey },
    point: { x: round(point.x, 2), y: round(point.y, 2) },
  });
};
