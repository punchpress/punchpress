import { round } from "@punchpress/engine";
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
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

  useEffect(() => {
    if (activeTool !== "lasso") {
      lastClientPointRef.current = null;
      return;
    }

    const handleModifierChange = (event: KeyboardEvent) => {
      if (lastClientPointRef.current && MODIFIER_KEYS.has(event.key)) {
        dispatchLassoTracking(editor, lastClientPointRef.current, event);
      }
    };

    window.addEventListener("keydown", handleModifierChange);
    window.addEventListener("keyup", handleModifierChange);
    return () => {
      window.removeEventListener("keydown", handleModifierChange);
      window.removeEventListener("keyup", handleModifierChange);
    };
  }, [activeTool, editor]);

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
  editor,
  clientPoint: { x: number; y: number },
  { altKey, shiftKey }: Modifiers
) => {
  const point = getCanvasClientPoint(editor, clientPoint.x, clientPoint.y);

  editor.dispatchCanvasPointerMove({
    event: { altKey, shiftKey },
    point: { x: round(point.x, 2), y: round(point.y, 2) },
  });
};
