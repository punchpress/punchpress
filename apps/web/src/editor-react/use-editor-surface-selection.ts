import type { Editor } from "@punchpress/engine";
import { useCallback, useRef, useSyncExternalStore } from "react";
import shallow from "zustand/shallow";
import { subscribeEditorSession } from "./subscribe-editor-session";
import { useEditor } from "./use-editor";

interface SelectionCache<Value> {
  revision: number;
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value;
  state: ReturnType<Editor["getState"]>;
  value: Value;
}

export const useEditorSurfaceSelection = <Value>(
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value
): Value => {
  const editor = useEditor();
  const cache = useRef<SelectionCache<Value> | null>(null);
  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubscribePreview =
        editor.selection.preview.subscribeInteraction(listener);
      const unsubscribeStore = subscribeEditorSession(editor, listener);

      return () => {
        unsubscribePreview();
        unsubscribeStore();
      };
    },
    [editor]
  );
  const getSnapshot = () => {
    const state = editor.getState();
    const revision = editor.selection.preview.getInteractionRevision();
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
