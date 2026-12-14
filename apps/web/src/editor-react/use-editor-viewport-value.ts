import { useCallback, useSyncExternalStore } from "react";
import { useEditor } from "./use-editor";

export const useEditorViewportValue = <Value>(
  selector: (editor: ReturnType<typeof useEditor>) => Value
) => {
  const editor = useEditor();
  const subscribe = useCallback(
    (listener: () => void) => editor.viewport.subscribePresentation(listener),
    [editor]
  );
  const getSnapshot = () => selector(editor);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
