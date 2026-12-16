import type { Editor } from "@punchpress/engine";
import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
export const getFocusParentId = (parentId: string | null | undefined) => {
  return parentId && parentId !== ROOT_PARENT_ID ? parentId : null;
};

export const handleLayerDoubleClick = ({
  editor,
  isContainer,
  isSelected,
  node,
  nodeId,
  selectedCount,
}: {
  editor: Editor;
  isContainer: boolean;
  isSelected: boolean;
  node: NodeDocument;
  nodeId: string;
  selectedCount: number;
}) => {
  if (isContainer) {
    if (!(isSelected && selectedCount === 1)) {
      editor.selection.select(nodeId);
      return;
    }

    editor.selection.setFocusedGroup(nodeId);
    editor.selection.clearPreservingFocus();
    return;
  }

  editor.selection.setFocusedGroup(getFocusParentId(node.parentId));

  if (
    node.type === "text" &&
    editor.nodes.getEditCapabilities(nodeId)?.canEditText
  ) {
    editor.tools.textEditing.start(node);
    return;
  }

  if (
    editor.nodes.getEditCapabilities(nodeId)?.requiresPathEditing &&
    editor.tools.pathEditing.start(nodeId)
  ) {
    editor.tools.setActive("node");
  }
};
