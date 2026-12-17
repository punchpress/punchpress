import { type Editor, measurePerf } from "@punchpress/engine";
import { useCallback, useRef, useSyncExternalStore } from "react";
import shallow from "zustand/shallow";
import { subscribeEditorSession } from "./subscribe-editor-session";
import { useEditor } from "./use-editor";

interface EditorValueCache<Value> {
  perfLabel: string | null;
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value;
  state: ReturnType<Editor["getState"]>;
  value: Value;
}

export const useEditorValue = <Value>(
  selector: (editor: Editor, state: ReturnType<Editor["getState"]>) => Value,
  perfLabel: string | null = null
): Value => {
  const editor = useEditor();
  const cache = useRef<EditorValueCache<Value> | null>(null);
  const subscribe = useCallback(
    (listener: () => void) => subscribeEditorSession(editor, listener),
    [editor]
  );
  const getSnapshot = () => {
    const state = editor.getState();
    const cached = cache.current;

    if (
      cached &&
      cached.state === state &&
      cached.selector === selector &&
      cached.perfLabel === perfLabel
    ) {
      return cached.value;
    }

    const nextValue = perfLabel
      ? measurePerf(perfLabel, () => selector(editor, state))
      : selector(editor, state);
    const value =
      cached && shallow(cached.value, nextValue) ? cached.value : nextValue;

    cache.current = { perfLabel, selector, state, value };

    return value;
  };

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
