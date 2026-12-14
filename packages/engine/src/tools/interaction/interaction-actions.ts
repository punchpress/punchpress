import {
  beginSelectionDragInteractionState,
  beginSelectionRotationInteractionState,
  beginTextPathPositioningInteractionState,
  type EditorStorePatch,
  endSelectionDragInteractionState,
  endSelectionRotationInteractionState,
  endTextPathPositioningInteractionState,
  enterPathEditingInteractionState,
  exitPathEditingInteractionState,
} from "../../document";
import type { Editor } from "../../editor";

const applyInteractionState = (editor: Editor, patch: EditorStorePatch) => {
  editor.getState().applyInteractionState(patch);
};

const selectDirectNode = (
  editor: Editor,
  nodeId: string | null | undefined
) => {
  if (!nodeId) {
    return;
  }

  if (
    editor.selection.focusedGroupId &&
    nodeId !== editor.selection.focusedGroupId &&
    !editor.nodes.isDescendantOf(nodeId, editor.selection.focusedGroupId)
  ) {
    editor.selection.setFocusedGroup(null);
  }

  editor.getState().selectNode(nodeId);
};

export const startPathEditing = (
  editor: Editor,
  nodeId: string | null = editor.selection.id
) => {
  const targetNodeId = editor.tools.pathEditing.getEntryNodeId(nodeId);

  if (
    !(targetNodeId && editor.tools.pathEditing.canStart(targetNodeId)) ||
    editor.tools.textEditing.nodeId
  ) {
    return false;
  }

  if (!editor.selection.isSelected(targetNodeId)) {
    selectDirectNode(editor, targetNodeId);
  }

  editor.tools.pathEditing.clearPreview();
  applyInteractionState(editor, enterPathEditingInteractionState(targetNodeId));
  return true;
};

export const stopPathEditing = (editor: Editor) => {
  const pathEditingNodeId = editor.tools.pathEditing.nodeId;

  if (!pathEditingNodeId) {
    return false;
  }

  const selectionOwnerNodeId =
    editor.tools.pathEditing.getVisualOwnerNodeId(pathEditingNodeId);
  const shouldRestoreSelectionOwner =
    editor.selection.ids.length === 1 &&
    editor.selection.id === pathEditingNodeId &&
    selectionOwnerNodeId &&
    selectionOwnerNodeId !== pathEditingNodeId;

  editor.tools.current.onPathEditingStopped?.();
  editor.tools.pathEditing.clearPreview(pathEditingNodeId);
  applyInteractionState(editor, exitPathEditingInteractionState());

  if (shouldRestoreSelectionOwner) {
    editor.selection.select(selectionOwnerNodeId);
  }

  return true;
};

export const beginSelectionDragInteraction = (editor: Editor) => {
  applyInteractionState(editor, beginSelectionDragInteractionState());
};

export const endSelectionDragInteraction = (editor: Editor) => {
  applyInteractionState(editor, endSelectionDragInteractionState());
};

export const beginSelectionRotationInteraction = (editor: Editor) => {
  applyInteractionState(editor, beginSelectionRotationInteractionState());
};

export const endSelectionRotationInteraction = (editor: Editor) => {
  applyInteractionState(editor, endSelectionRotationInteractionState());
};

export const beginTextPathPositioningInteraction = (editor: Editor) => {
  applyInteractionState(editor, beginTextPathPositioningInteractionState());
};

export const endTextPathPositioningInteraction = (editor: Editor) => {
  applyInteractionState(editor, endTextPathPositioningInteractionState());
};
