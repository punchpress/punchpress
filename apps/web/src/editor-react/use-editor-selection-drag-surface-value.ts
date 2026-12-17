import type { Editor } from "@punchpress/engine";
import { useCallback, useRef, useSyncExternalStore } from "react";
import shallow from "zustand/shallow";
import { subscribeEditorSession } from "./subscribe-editor-session";
import { useEditor } from "./use-editor";

interface SelectionDragSurfaceCache<Value> {
  revision: number;
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value;
  state: ReturnType<Editor["getState"]>;
  value: Value;
}

export const useEditorSelectionDragSurfaceValue = <Value>(
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value
): Value => {
  const editor = useEditor();
  const cache = useRef<SelectionDragSurfaceCache<Value> | null>(null);
  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubscribeDrag = editor.selection.preview.subscribeDrag(listener);
      const unsubscribeStore = subscribeEditorSession(editor, listener);

      return () => {
        unsubscribeDrag();
        unsubscribeStore();
      };
    },
    [editor]
  );
  const getSnapshot = () => {
    const state = editor.getState();
    const revision = editor.selection.preview.getDragRevision();
    const cached = cache.current;

    if (
      cached &&
      cached.state === state &&
      cached.revision === revision &&
      cached.selector === selector
    ) {
      return cached.value;
    }

    const nextValue = selector(editor, state);
    const value =
      cached && shallow(cached.value, nextValue) ? cached.value : nextValue;

    cache.current = { revision, selector, state, value };

    return value;
  };

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
