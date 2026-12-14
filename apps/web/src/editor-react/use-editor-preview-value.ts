import type { Editor } from "@punchpress/engine";
import { useSyncExternalStore } from "react";
import { useEditor } from "./use-editor";

export const useEditorPreviewValue = <Value>(
  selector: (editor: Editor) => Value
): Value => {
  const editor = useEditor();

  useSyncExternalStore(
    (listener: () => void) =>
      editor.selection.preview.subscribeInteraction(listener),
    () => editor.selection.preview.getInteractionRevision(),
    () => 0
  );

  return selector(editor);
};
