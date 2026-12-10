export const mountEditor = (editor, { container = null } = {}) => {
  editor.container = container;
  editor.rasterSurface?.retainTargets?.(editor.nodes.map((node) => node.id));
  editor.preloadFonts();
  editor.initializeLocalFonts().catch((error) => {
    editor
      .getState()
      .setFontCatalogState(
        "error",
        error instanceof Error
          ? error.message
          : "Unable to initialize local fonts."
      );
  });

  if (!editor.unsubscribe) {
    let previousNodes = editor.nodes;

    editor.unsubscribe = editor.sessionStore.subscribe((state) => {
      if (state.nodes === previousNodes) {
        return;
      }

      previousNodes = state.nodes;
      editor.rasterSurface?.retainTargets?.(
        state.nodes.map((node) => node.id)
      );
      editor.preloadFonts(state.nodes);
    });
  }
};

export const disposeEditor = (editor) => {
  editor.unsubscribe?.();
  editor.unsubscribe = null;
  editor.container = null;

  editor.cancelPendingViewportFocus();
};
