export const focusEditor = (editor, { focusContainer = true } = {}) => {
  editor.getState().setFocused(true);

  const container = editor.container;

  if (!(focusContainer && container)) {
    return;
  }

  if (!container.contains?.(container.ownerDocument?.activeElement)) {
    container.focus({ preventScroll: true });
  }
};

export const blurEditor = (editor) => {
  editor.getState().setFocused(false);
  editor.handleBlur();
};
