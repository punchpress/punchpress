import { commitOpenOptionScrub } from "../document/options/set-option";
import { measurePerf } from "../document/perf/perf-hooks";
import { PERF_SPANS } from "../document/perf/perf-labels";
import type { Editor } from "../editor";
import type { HistoryEffect } from "./history-manager";

export interface EditorHistorySlice {
  cancelGesture(mark: string | null): boolean;
  readonly canRedo: boolean;
  readonly canUndo: boolean;
  commitHistoryStep(
    mark: string | null,
    effect?: HistoryEffect | null
  ): boolean;
  readonly hasOpenHistoryStep: boolean;
  markHistoryStep(name?: string): string;
  redo(): boolean;
  resetHistory(): void;
  revertToMark(mark: string | null): boolean;
  undo(): boolean;
}

const replayEditorHistory = (editor: Editor, direction: "redo" | "undo") => {
  const historyTool = editor.currentTool;
  const previousSelectedNodeIds = editor.selectedNodeIds;
  const previousNodes = editor.nodes;
  editor.cancelRasterResize();
  editor.cancelRasterStroke();
  const didReplay =
    direction === "undo" ? editor.history.undo() : editor.history.redo();

  if (!didReplay) {
    return false;
  }

  if (editor.nodes !== previousNodes) {
    editor.getState().loadNodes(editor.nodes);
    const restoredNodeIds = new Set(editor.nodes.map((node) => node.id));
    const nextSelectedNodeIds = previousSelectedNodeIds.filter((nodeId) =>
      restoredNodeIds.has(nodeId)
    );

    if (nextSelectedNodeIds.length > 0) {
      editor.getState().selectNodes(nextSelectedNodeIds);
    }
  }

  if (typeof window === "undefined") {
    editor.onViewportChange?.();
  } else {
    window.requestAnimationFrame(() => {
      editor.onViewportChange?.();
    });
  }

  historyTool.onHistoryChanged?.(direction);
  return true;
};

export const editorHistorySlice: EditorHistorySlice & ThisType<Editor> = {
  get canRedo() {
    return this.history.canRedo;
  },

  get canUndo() {
    return this.history.canUndo;
  },

  get hasOpenHistoryStep() {
    return this.history.hasOpenMark;
  },

  markHistoryStep(name) {
    commitOpenOptionScrub(this);
    return this.history.mark(name);
  },

  commitHistoryStep(mark, effect = null) {
    return this.history.commit(mark, effect);
  },

  cancelGesture(mark) {
    this.setSelectionDragPreview(null);
    this.setSnapGuides([]);
    return this.history.bailToMark(mark);
  },

  revertToMark(mark) {
    return this.history.bailToMark(mark);
  },

  redo() {
    commitOpenOptionScrub(this);
    return measurePerf(PERF_SPANS.historyRedoApply, () =>
      replayEditorHistory(this, "redo")
    );
  },

  undo() {
    commitOpenOptionScrub(this);
    return measurePerf(PERF_SPANS.historyUndoApply, () =>
      replayEditorHistory(this, "undo")
    );
  },

  resetHistory() {
    this.history.clear();
    this.pixelSelection.reset();
    this.editingHistoryMark = null;
    this.markDocumentSaved();
  },
};
