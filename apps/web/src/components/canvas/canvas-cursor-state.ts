import type { Editor } from "@punchpress/engine";
import { getVectorPenHoverCursorCompanion } from "@/editor-react/vector-path-bridge";
import { getActiveCanvasCursorCompanion } from "./canvas-cursor-policy";

export const getCanvasCursorCompanion = (
  editor: Editor,
  state: ReturnType<Editor["getState"]>
) => {
  return (
    getVectorPenHoverCursorCompanion(editor, state) ||
    getActiveCanvasCursorCompanion(editor.hostRef)
  );
};
