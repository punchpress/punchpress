import type { Editor } from "@punchpress/engine";
import { useEditorSurfaceSelection } from "./use-editor-surface-selection";

export const useEditorSurfaceValue = <Value>(
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value
): Value => {
  return useEditorSurfaceSelection(selector);
};
