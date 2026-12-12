import { type Editor, measurePerf } from "@punchpress/engine";
import { useCallback } from "react";
import { useStore } from "zustand";
import shallow from "zustand/shallow";
import { useEditor } from "./use-editor";

export const useEditorValue = <Value>(
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value,
  perfLabel: string | null = null
): Value => {
  const editor = useEditor();
  const selectState = useCallback(
    (state: ReturnType<Editor["getState"]>) => {
      if (!perfLabel) {
        return selector(editor, state);
      }

      return measurePerf(perfLabel, () => selector(editor, state));
    },
    [editor, perfLabel, selector]
  );

  return useStore(editor.sessionStore, selectState, shallow) as Value;
};
