import { measurePerf } from "../document/perf/perf-hooks";
import { PERF_SPANS } from "../document/perf/perf-labels";
import type { Editor } from "../editor";
import {
  type EditorSelectionDragPreview,
  shouldNotifyInteractionPreviewForSelectionDragPreview,
} from "../editor-types";

export interface EditorPreviewSlice {
  getInteractionPreviewRevision(): number;
  getSelectionDragPreviewRevision(): number;
  readonly isSelectionDragging: boolean;
  readonly isSelectionRotating: boolean;
  readonly isTextPathPositioning: boolean;
  notifyInteractionPreviewChanged(): void;
  notifySelectionDragPreviewChanged(): void;
  readonly selectionDragPreview: EditorSelectionDragPreview | null;
  setSelectionDragging(isSelectionDragging: boolean): void;
  setSelectionDragPreview(
    selectionDragPreview: EditorSelectionDragPreview | null
  ): void;
  setSelectionRotating(isSelectionRotating: boolean): void;
  setTextPathPositioning(isTextPathPositioning: boolean): void;
  subscribeInteractionPreview(listener: () => void): () => void;
  subscribeSelectionDragPreview(listener: () => void): () => void;
}

export const editorPreviewSlice: EditorPreviewSlice & ThisType<Editor> = {
  get isSelectionDragging() {
    return this.getState().isSelectionDragging;
  },

  get selectionDragPreview() {
    return this.selectionDragPreviewState;
  },

  get isSelectionRotating() {
    return this.getState().isSelectionRotating;
  },

  get isTextPathPositioning() {
    return this.getState().isTextPathPositioning;
  },

  setSelectionDragging(isSelectionDragging) {
    this.getState().setSelectionDragging(isSelectionDragging);
  },

  setSelectionDragPreview(selectionDragPreview) {
    if (selectionDragPreview) {
      this.interruptContinuousZoom("edit");
    }

    const previousPreview = this.selectionDragPreviewState;
    this.selectionDragPreviewState = selectionDragPreview || null;
    this.notifySelectionDragPreviewChanged();

    if (
      shouldNotifyInteractionPreviewForSelectionDragPreview(
        previousPreview,
        selectionDragPreview
      )
    ) {
      this.notifyInteractionPreviewChanged();
    }
  },

  setSelectionRotating(isSelectionRotating) {
    this.getState().setSelectionRotating(isSelectionRotating);
  },

  setTextPathPositioning(isTextPathPositioning) {
    this.getState().setTextPathPositioning(isTextPathPositioning);
  },

  getInteractionPreviewRevision() {
    return this.interactionPreviewRevision;
  },

  getSelectionDragPreviewRevision() {
    return this.selectionDragPreviewRevision;
  },

  notifyInteractionPreviewChanged() {
    measurePerf(PERF_SPANS.interactionPreviewNotify, () => {
      this.interactionPreviewRevision += 1;

      for (const listener of this.interactionPreviewListeners) {
        listener();
      }
    });
  },

  subscribeInteractionPreview(listener) {
    this.interactionPreviewListeners.add(listener);

    return () => {
      this.interactionPreviewListeners.delete(listener);
    };
  },

  notifySelectionDragPreviewChanged() {
    measurePerf(PERF_SPANS.selectionDragPreviewNotify, () => {
      this.selectionDragPreviewRevision += 1;

      for (const listener of this.selectionDragPreviewListeners) {
        listener();
      }
    });
  },

  subscribeSelectionDragPreview(listener) {
    this.selectionDragPreviewListeners.add(listener);

    return () => {
      this.selectionDragPreviewListeners.delete(listener);
    };
  },
};
