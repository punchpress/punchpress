import type { Editor } from "@punchpress/engine";
import { useSyncExternalStore } from "react";
import { useStore } from "zustand";
import shallow from "zustand/shallow";
import { useEditor } from "./use-editor";

export const useEditorSurfaceValue = <Value>(
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value
): Value => {
  const editor = useEditor();

  useSyncExternalStore(
    (listener: () => void) =>
      editor.selection.preview.subscribeInteraction(listener),
    () => editor.selection.preview.getInteractionRevision(),
    () => 0
  );

  return useStore(
    editor.sessionStore,
    (state) => selector(editor, state),
    shallow
  ) as Value;
};
