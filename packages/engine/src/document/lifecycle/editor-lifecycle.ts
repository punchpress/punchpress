import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { EditorStoreState } from "../state/store/editor-store-types";

export const mountEditor = (
  editor: Editor,
  { container = null }: { container?: HTMLElement | null } = {}
) => {
  editor.container = container;
  editor.rasterSurface?.retainTargets?.(
    editor.nodes.all.map((node: NodeDocument) => node.id)
  );
  editor.nodes.fonts.preload();
  editor.nodes.fonts.initializeLocal().catch((error: unknown) => {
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
    let previousNodes = editor.nodes.all;

    editor.unsubscribe = editor.sessionStore.subscribe(
      (state: EditorStoreState) => {
        if (state.nodes === previousNodes) {
          return;
        }

        previousNodes = state.nodes;
        editor.rasterSurface?.retainTargets?.(
          state.nodes.map((node: NodeDocument) => node.id)
        );
        editor.nodes.fonts.preload(state.nodes);
      }
    );
  }
};

export const unmountEditor = (editor: Editor) => {
  editor.unsubscribe?.();
  editor.unsubscribe = null;
  editor.container = null;

  editor.viewport.cancelPendingFocus();
};

export const disposeEditor = (editor: Editor) => {
  unmountEditor(editor);
};
