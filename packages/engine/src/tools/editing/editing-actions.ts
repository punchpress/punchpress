import type { TextNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

export const cancelEditing = (editor: Editor) => {
  editor.getState().cancelEditing();
  editor.history.revertToMark(editor.editingHistoryMark);
  editor.editingHistoryMark = null;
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

  const previousToolId = editor.tools.active;

  if (toolId !== editor.tools.active) {
    editor.tools.current.onDeactivate?.({
      nextToolId: toolId,
    });
  }

  if (toolId !== "text" && editor.tools.textEditing.nodeId) {
    finalizeEditing(editor);
  }

  editor.getState().setActiveTool(toolId);

  if (toolId !== previousToolId) {
    editor.tools.current.onActivate?.({
      previousToolId,
    });
  }
};

export const setEditingText = (editor: Editor, value: string) => {
  editor.getState().setEditingText(value);
};

export const startEditing = (editor: Editor, node: TextNodeDocument) => {
  if (
    editor.tools.textEditing.nodeId &&
    editor.tools.textEditing.nodeId !== node.id
  ) {
    finalizeEditing(editor);
  }

  if (!editor.editingHistoryMark) {
    editor.editingHistoryMark = editor.history.mark("edit text");
  }

  editor.getState().startEditing(node);
};

export const finishEditingIfNeeded = (editor: Editor) => {
  if (!editor.tools.textEditing.nodeId) {
    return;
  }

  finalizeEditing(editor);
};

const commitEditingHistoryStep = (editor: Editor) => {
  if (!editor.editingHistoryMark) {
    return;
  }

  editor.history.commit(editor.editingHistoryMark);
  editor.editingHistoryMark = null;
};
