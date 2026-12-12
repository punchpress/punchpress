import type { Editor } from "@punchpress/engine";
import { useCallback, useRef, useSyncExternalStore } from "react";
import { isStructurallyEqual } from "./is-structurally-equal";
import { useEditor } from "./use-editor";

export const useValue = <T>(
  read: (editor: Editor) => T,
  isEqual: (left: T, right: T) => boolean = isStructurallyEqual
): T => {
  const editor = useEditor();
  return useEditorSignalValue(
    editor,
    useCallback((listener: () => void) => editor.subscribe(listener), [editor]),
    () => read(editor),
    isEqual
  );
};

export const useEditorSignalValue = <T>(
  editor: Editor,
  subscribe: (listener: () => void) => () => void,
  read: () => T,
  isEqual: (left: T, right: T) => boolean
): T => {
  const cache = useRef<{ editor: Editor; value: T } | null>(null);
  const getSnapshot = () => {
    const next = read();
    const previous = cache.current;

    if (previous?.editor === editor && isEqual(previous.value, next)) {
      return previous.value;
    }

    cache.current = { editor, value: next };
    return next;
  };

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
