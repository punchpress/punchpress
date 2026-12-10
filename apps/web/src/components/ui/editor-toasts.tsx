import type { Editor } from "@punchpress/engine";
import { useEffect } from "react";
import { useEditor } from "@/editor-react/use-editor";
import {
  type ShowToastOptions,
  showToastWith,
  type ToastManager,
  useToastManager,
} from "./toast";

// Toasts belong to the editor's ToastProvider, so two editors on a page keep
// their own. Command tables and other non-React callers reach them by editor.
const managers = new WeakMap<Editor, ToastManager>();

export const EditorToastRegistration = () => {
  const editor = useEditor();
  const toastManager = useToastManager();

  useEffect(() => {
    if (!toastManager) {
      return;
    }

    managers.set(editor, toastManager);

    return () => {
      if (managers.get(editor) === toastManager) {
        managers.delete(editor);
      }
    };
  }, [editor, toastManager]);

  return null;
};

export const showEditorToast = (editor: Editor, options: ShowToastOptions) => {
  return showToastWith(managers.get(editor), options);
};

export const closeEditorToast = (
  editor: Editor,
  toastId: string | undefined
) => {
  if (toastId) {
    managers.get(editor)?.close(toastId);
  }
};
