import type { Editor } from "@punchpress/engine";

export const drillIntoGroupSelection = (editor: Editor, nodeId: string) => {
  const selectionTargetNodeId = editor.getSelectionTargetNodeId(nodeId);
  const selectionTargetNode = selectionTargetNodeId
    ? editor.getNode(selectionTargetNodeId)
    : null;

  if (!(selectionTargetNode && editor.isGroupNode(selectionTargetNode.id))) {
    return false;
  }

  if (
    editor.selection.ids.length !== 1 ||
    editor.selection.id !== selectionTargetNode.id
  ) {
    editor.selection.select(selectionTargetNode.id);
    return true;
  }

  editor.selection.setFocusedGroup(selectionTargetNode.id);
  editor.selection.select(nodeId);
  return true;
};
