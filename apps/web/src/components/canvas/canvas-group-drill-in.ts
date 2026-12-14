import type { Editor } from "@punchpress/engine";

export const drillIntoGroupSelection = (editor: Editor, nodeId: string) => {
  const selectionTargetNodeId = editor.nodes.getSelectionTargetId(nodeId);
  const selectionTargetNode = selectionTargetNodeId
    ? editor.nodes.get(selectionTargetNodeId)
    : null;

  if (!(selectionTargetNode && editor.nodes.isGroup(selectionTargetNode.id))) {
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
