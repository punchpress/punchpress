import type { Editor } from "../../editor";

export const focusEditor = (
  editor: Editor,
  { focusContainer = true }: { focusContainer?: boolean } = {}
) => {
  editor.getState().setFocused(true);

  const container = editor.container;

  if (!(focusContainer && container)) {
    return;
  }

  if (!container.contains?.(container.ownerDocument?.activeElement)) {
    container.focus({ preventScroll: true });
  }
};

export const blurEditor = (editor: Editor) => {
  editor.getState().setFocused(false);
  editor.tools.handleBlur();
};
