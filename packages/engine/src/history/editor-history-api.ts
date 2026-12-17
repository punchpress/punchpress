import type { PunchRecord } from "@punchpress/punch-schema";
import { commitOpenOptionScrub } from "../document";
import type { Editor } from "../editor";
import { measurePerf } from "../perf-hooks";
import { PERF_SPANS } from "../perf-labels";
import type { HistoryEffect, HistoryMode } from "./history-manager";

export interface EditorHistoryApi {
  cancelGesture(mark: string | null): boolean;
  readonly canRedo: boolean;
  readonly canUndo: boolean;
  commit(mark: string | null, effect?: HistoryEffect | null): boolean;
  getNumUndos(): number;
  readonly hasOpenStep: boolean;
  mark(name?: string): string;
  rebaseChange(change: [PunchRecord, PunchRecord], hasLocalPush: boolean): void;
  redo(): boolean;
  reset(): void;
  revertToMark(mark: string | null): boolean;
  run<T>(fn: () => T, options?: { history?: HistoryMode }): T;
  undo(): boolean;
}

const replayEditorHistory = (editor: Editor, direction: "redo" | "undo") => {
  if (editor.pixelSelection.edit.active) {
    editor.pixelSelection.edit.cancel();
    return true;
  }
  const historyTool = editor.tools.current;
  const previousSelectedNodeIds = editor.selection.ids;
  const previousNodes = editor.nodes.all;
  editor.raster.cancelResize();
  editor.raster.cancelStroke();
  const didReplay =
    direction === "undo"
      ? editor.historyManager.undo()
      : editor.historyManager.redo();

  if (!didReplay) {
    return false;
  }

  if (editor.nodes.all !== previousNodes) {
    editor.getState().loadNodes(editor.nodes.all);
    const restoredNodeIds = new Set(editor.nodes.all.map((node) => node.id));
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

export const createEditorHistoryApi = (editor: Editor): EditorHistoryApi => ({
  get canRedo() {
    return editor.historyManager.canRedo;
  },

  get canUndo() {
    return editor.historyManager.canUndo;
  },

  get hasOpenStep() {
    return editor.historyManager.hasOpenMark;
  },

  getNumUndos() {
    return editor.historyManager.getNumUndos();
  },

  mark(name) {
    commitOpenOptionScrub(editor);
    return editor.historyManager.mark(name);
  },

  commit(mark, effect = null) {
    return editor.historyManager.commit(mark, effect);
  },

  cancelGesture(mark) {
    editor.selection.preview.setDrag(null);
    editor.selection.setSnapGuides([]);
    return editor.historyManager.bailToMark(mark);
  },

  revertToMark(mark) {
    return editor.historyManager.bailToMark(mark);
  },

  run(fn, options) {
    return editor.run(fn, options);
  },

  rebaseChange(change, hasLocalPush) {
    editor.historyManager.rebaseChange(change, hasLocalPush);
  },

  redo() {
    commitOpenOptionScrub(editor);
    return measurePerf(PERF_SPANS.historyRedoApply, () =>
      replayEditorHistory(editor, "redo")
    );
  },

  undo() {
    commitOpenOptionScrub(editor);
    return measurePerf(PERF_SPANS.historyUndoApply, () =>
      replayEditorHistory(editor, "undo")
    );
  },

  reset() {
    editor.historyManager.clear();
    editor.pixelSelection.reset();
    editor.editingHistoryMark = null;
    editor.document.markSaved();
  },
});
