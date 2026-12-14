import type { Editor } from "@punchpress/engine";
import { useSyncExternalStore } from "react";
import { useStore } from "zustand";
import shallow from "zustand/shallow";
import { useEditor } from "./use-editor";

export const useEditorPathEditingPreviewSurfaceValue = <Value>(
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value
): Value => {
  const editor = useEditor();

  useSyncExternalStore(
    (listener: () => void) =>
      editor.tools.pathEditing.subscribePreview(listener),
    () => editor.tools.pathEditing.getPreviewRevision(),
    () => 0
  );

  return useStore(
    editor.sessionStore,
    (state) => selector(editor, state),
    shallow
  ) as Value;
};
