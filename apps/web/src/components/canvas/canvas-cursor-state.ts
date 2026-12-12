import type { Editor } from "@punchpress/engine";
import { getActiveCanvasCursorCompanion } from "./canvas-cursor-policy";
import { getVectorPenHoverCursorCompanion } from "./canvas-overlay/vector-path/pen-hover";

export const getCanvasCursorCompanion = (
  editor: Editor,
  state: ReturnType<Editor["getState"]>
) => {
  return (
    getVectorPenHoverCursorCompanion(editor, state) ||
    getActiveCanvasCursorCompanion(editor.hostRef)
  );
};
