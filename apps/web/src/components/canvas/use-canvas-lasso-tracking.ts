import type { Editor } from "@punchpress/engine";
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useRef,
} from "react";
import { round } from "@/lib/math";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { useTargetEvent } from "../../platform/use-target-event";
import { getCanvasClientPoint } from "./canvas-client-point";

const MODIFIER_KEYS = new Set(["Alt", "Shift"]);

interface Modifiers {
  altKey: boolean;
  shiftKey: boolean;
}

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

  editor.tools.dispatchCanvasPointerMove({
    event: { altKey, shiftKey },
    point: { x: round(point.x, 2), y: round(point.y, 2) },
  });
};
