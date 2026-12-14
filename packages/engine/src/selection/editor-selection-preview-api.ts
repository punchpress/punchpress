import type { Editor } from "../editor";
import {
  type EditorSelectionDragPreview,
  shouldNotifyInteractionPreviewForSelectionDragPreview,
} from "../editor-types";
import { measurePerf } from "../perf-hooks";
import { PERF_SPANS } from "../perf-labels";

export interface EditorSelectionPreviewApi {
  readonly drag: EditorSelectionDragPreview | null;
  getDragRevision(): number;
  getInteractionRevision(): number;
  readonly isDragging: boolean;
  readonly isRotating: boolean;
  readonly isTextPathPositioning: boolean;
  notifyDragChanged(): void;
  notifyInteractionChanged(): void;
  setDrag(selectionDragPreview: EditorSelectionDragPreview | null): void;
  setDragging(isDragging: boolean): void;
  setRotating(isRotating: boolean): void;
  setTextPathPositioning(isTextPathPositioning: boolean): void;
  subscribeDrag(listener: () => void): () => void;
  subscribeInteraction(listener: () => void): () => void;
}

export const createEditorSelectionPreviewApi = (
  editor: Editor
): EditorSelectionPreviewApi => {
  const api: EditorSelectionPreviewApi = {
    get isDragging() {
      return editor.getState().isSelectionDragging;
    },

    get drag() {
      return editor.selectionDragPreviewState;
    },

    get isRotating() {
      return editor.getState().isSelectionRotating;
    },

    get isTextPathPositioning() {
      return editor.getState().isTextPathPositioning;
    },

    setDragging(isDragging) {
      editor.getState().setSelectionDragging(isDragging);
    },

    setDrag(selectionDragPreview) {
      if (selectionDragPreview) {
        editor.viewport.interruptContinuousZoom("edit");
      }

      const previousPreview = editor.selectionDragPreviewState;
      editor.selectionDragPreviewState = selectionDragPreview || null;
      api.notifyDragChanged();

      if (
        shouldNotifyInteractionPreviewForSelectionDragPreview(
          previousPreview,
          selectionDragPreview
        )
      ) {
        api.notifyInteractionChanged();
      }
    },

    setRotating(isRotating) {
      editor.getState().setSelectionRotating(isRotating);
    },

    setTextPathPositioning(isTextPathPositioning) {
      editor.getState().setTextPathPositioning(isTextPathPositioning);
    },

    getInteractionRevision() {
      return editor.interactionPreviewRevision;
    },

    getDragRevision() {
      return editor.selectionDragPreviewRevision;
    },

    notifyInteractionChanged() {
      measurePerf(PERF_SPANS.interactionPreviewNotify, () => {
        editor.interactionPreviewRevision += 1;

        for (const listener of editor.interactionPreviewListeners) {
          listener();
        }
      });
    },

    subscribeInteraction(listener) {
      editor.interactionPreviewListeners.add(listener);

      return () => {
        editor.interactionPreviewListeners.delete(listener);
      };
    },

    notifyDragChanged() {
      measurePerf(PERF_SPANS.selectionDragPreviewNotify, () => {
        editor.selectionDragPreviewRevision += 1;

        for (const listener of editor.selectionDragPreviewListeners) {
          listener();
        }
      });
    },

    subscribeDrag(listener) {
      editor.selectionDragPreviewListeners.add(listener);

      return () => {
        editor.selectionDragPreviewListeners.delete(listener);
      };
    },
  };

  return api;
};
