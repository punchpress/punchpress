import type { Editor } from "@punchpress/engine";
import { useEditorRegistration } from "@/editor-react/use-editor-registration";
import {
  type ShowToastOptions,
  showToastWith,
  type ToastManager,
  useToastManager,
} from "./toast";

const toastManagersByEditor = new WeakMap<Editor, ToastManager>();

export const EditorToastRegistration = () => {
  useEditorRegistration(toastManagersByEditor, useToastManager());

  return null;
};

export const showEditorToast = (editor: Editor, options: ShowToastOptions) => {
  return showToastWith(toastManagersByEditor.get(editor), options);
};

export const closeEditorToast = (
  editor: Editor,
  toastId: string | undefined
) => {
  if (toastId) {
    toastManagersByEditor.get(editor)?.close(toastId);
  }
};
