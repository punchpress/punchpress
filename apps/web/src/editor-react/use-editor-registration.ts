import type { Editor } from "@punchpress/engine";
import { useEffect } from "react";
import { useEditor } from "./use-editor";

export const useEditorRegistration = <Value extends object>(
  registry: WeakMap<Editor, Value>,
  value: Value | null | undefined
) => {
  const editor = useEditor();

  useEffect(() => {
    if (!value) {
      return;
    }

    registry.set(editor, value);

    return () => {
      if (registry.get(editor) === value) {
        registry.delete(editor);
      }
    };
  }, [editor, registry, value]);
};
