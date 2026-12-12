import type { EditorStorePatch } from "../../document/state/store/editor-store-types";
import {
  beginSelectionDragInteractionState,
  beginSelectionRotationInteractionState,
  beginTextPathPositioningInteractionState,
  endSelectionDragInteractionState,
  endSelectionRotationInteractionState,
  endTextPathPositioningInteractionState,
  enterPathEditingInteractionState,
  exitPathEditingInteractionState,
} from "../../document/state/store/interaction-state";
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
    editor.focusedGroupId &&
    nodeId !== editor.focusedGroupId &&
    !editor.isDescendantOf(nodeId, editor.focusedGroupId)
  ) {
    editor.setFocusedGroup(null);
  }

  editor.getState().selectNode(nodeId);
};

export const startPathEditing = (
  editor: Editor,
  nodeId: string | null = editor.selectedNodeId
) => {
  const targetNodeId = editor.getPathEditingEntryNodeId(nodeId);

  if (
    !(targetNodeId && editor.canStartPathEditing(targetNodeId)) ||
    editor.editingNodeId
  ) {
    return false;
  }

  if (!editor.isSelected(targetNodeId)) {
    selectDirectNode(editor, targetNodeId);
  }

  editor.clearPathEditingPreview();
  applyInteractionState(editor, enterPathEditingInteractionState(targetNodeId));
  return true;
};

export const stopPathEditing = (editor: Editor) => {
  const pathEditingNodeId = editor.pathEditingNodeId;

  if (!pathEditingNodeId) {
    return false;
  }

  const selectionOwnerNodeId =
    editor.getPathEditingVisualOwnerNodeId(pathEditingNodeId);
  const shouldRestoreSelectionOwner =
    editor.selectedNodeIds.length === 1 &&
    editor.selectedNodeId === pathEditingNodeId &&
    selectionOwnerNodeId &&
    selectionOwnerNodeId !== pathEditingNodeId;

  editor.currentTool.onPathEditingStopped?.();
  editor.clearPathEditingPreview(pathEditingNodeId);
  applyInteractionState(editor, exitPathEditingInteractionState());

  if (shouldRestoreSelectionOwner) {
    editor.select(selectionOwnerNodeId);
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
