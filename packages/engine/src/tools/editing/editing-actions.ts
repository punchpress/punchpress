import type { TextNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

export const cancelEditing = (editor: Editor) => {
  editor.getState().cancelEditing();
  commitEditingHistoryStep(editor);
  editor.getState().setActiveTool("pointer");
};

export const commitEditing = (editor: Editor) => {
  editor.getState().commitEditing();
};

export const finalizeEditing = (editor: Editor) => {
  commitEditing(editor);
  commitEditingHistoryStep(editor);
  editor.getState().setActiveTool("pointer");
};

export const setActiveTool = (editor: Editor, toolId: string) => {
  if (!editor.tools.has(toolId)) {
    return;
  }

  const previousToolId = editor.activeTool;

  if (toolId !== editor.activeTool) {
    editor.currentTool.onDeactivate?.({
      nextToolId: toolId,
    });
  }

  if (toolId !== "text" && editor.editingNodeId) {
    finalizeEditing(editor);
  }

  editor.getState().setActiveTool(toolId);

  if (toolId !== previousToolId) {
    editor.currentTool.onActivate?.({
      previousToolId,
    });
  }
};

export const setEditingText = (editor: Editor, value: string) => {
  editor.getState().setEditingText(value);
};

export const startEditing = (editor: Editor, node: TextNodeDocument) => {
  if (editor.editingNodeId && editor.editingNodeId !== node.id) {
    finalizeEditing(editor);
  }

  if (!editor.editingHistoryMark) {
    editor.editingHistoryMark = editor.markHistoryStep("edit text");
  }

  editor.getState().startEditing(node);
};

export const finishEditingIfNeeded = (editor: Editor) => {
  if (!editor.editingNodeId) {
    return;
  }

  finalizeEditing(editor);
};

const commitEditingHistoryStep = (editor: Editor) => {
  if (!editor.editingHistoryMark) {
    return;
  }

  editor.commitHistoryStep(editor.editingHistoryMark);
  editor.editingHistoryMark = null;
};
