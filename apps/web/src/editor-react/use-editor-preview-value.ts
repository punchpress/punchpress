import type { Editor } from "@punchpress/engine";
import { useCallback, useRef, useSyncExternalStore } from "react";
import shallow from "zustand/shallow";
import { useEditor } from "./use-editor";

interface PreviewCache<Value> {
  revision: number;
  selector: (editor: Editor) => Value;
  value: Value;
}

export const useEditorPreviewValue = <Value>(
  selector: (editor: Editor) => Value
): Value => {
  const editor = useEditor();
  const cache = useRef<PreviewCache<Value> | null>(null);
  const subscribe = useCallback(
    (listener: () => void) =>
      editor.selection.preview.subscribeInteraction(listener),
    [editor]
  );
  const getSnapshot = () => {
    const revision = editor.selection.preview.getInteractionRevision();
    const cached = cache.current;

    if (
      cached &&
      cached.revision === revision &&
      cached.selector === selector
    ) {
      return cached.value;
    }

    const nextValue = selector(editor);
    const value =
      cached && shallow(cached.value, nextValue) ? cached.value : nextValue;

    cache.current = { revision, selector, value };

    return value;
  };

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
