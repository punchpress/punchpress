import type { Editor } from "@punchpress/engine";
import { useCallback, useRef, useSyncExternalStore } from "react";
import shallow from "zustand/shallow";
import { useEditor } from "./use-editor";

interface DragPreviewCache<Value> {
  revision: number;
  selector: (editor: Editor) => Value;
  value: Value;
}

export const useEditorSelectionDragPreviewValue = <Value>(
  selector: (editor: Editor) => Value
): Value => {
  const editor = useEditor();
  const cache = useRef<DragPreviewCache<Value> | null>(null);
  const subscribe = useCallback(
    (listener: () => void) => editor.selection.preview.subscribeDrag(listener),
    [editor]
  );
  const getSnapshot = () => {
    const revision = editor.selection.preview.getDragRevision();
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
