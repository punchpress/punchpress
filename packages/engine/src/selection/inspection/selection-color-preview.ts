import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { getNodeColorFields } from "./paint-color-fields";

export interface SelectionColorItem {
  fieldId: string;
  id: string;
  usageCount: number;
  value: string;
}

export interface SelectionColorChangeSession {
  affectedNodeIds?: ReadonlySet<string>;
  baseValue: string;
  nodeIds: string[];
  selectionColorId: string;
  targetFieldKeysByNodeId: Map<string, string[]>;
}

const getAffectedNodeIds = (
  editor: Editor,
  targetFieldKeysByNodeId: ReadonlyMap<string, string[]>
): ReadonlySet<string> => {
  const affectedNodeIds = new Set<string>();

  for (const targetNodeId of targetFieldKeysByNodeId.keys()) {
    let currentNodeId: string | null | undefined = targetNodeId;

    while (currentNodeId && !affectedNodeIds.has(currentNodeId)) {
      affectedNodeIds.add(currentNodeId);
      currentNodeId = editor.nodes.get(currentNodeId)?.parentId;
    }
  }

  return affectedNodeIds;
};

export const getSelectionColorPreviewNode = <
  TNode extends NodeDocument | null | undefined,
>(
  editor: Editor,
  node: TNode
): TNode => {
  const preview = editor.selectionColorPreviewState;
  const fieldKeys = node && preview?.targetFieldKeysByNodeId.get(node.id);

  if (!(node && preview && fieldKeys)) {
    return node;
  }

  let nextNode: NodeDocument = node;

  for (const field of getNodeColorFields(node)) {
    if (fieldKeys.includes(field.key) && field.value === preview.baseValue) {
      nextNode = {
        ...nextNode,
        ...field.setValue(nextNode, preview.value),
      } as NodeDocument;
    }
  }

  return nextNode as TNode;
};

export const updateSelectionColorChange = (
  editor: Editor,
  session: SelectionColorChangeSession | null | undefined,
  value: string
) => {
  if (!session) {
    return false;
  }

  const affectedNodeIds =
    session.affectedNodeIds ??
    getAffectedNodeIds(editor, session.targetFieldKeysByNodeId);
  session.affectedNodeIds = affectedNodeIds;

  editor.selectionColorPreviewState = {
    affectedNodeIds,
    baseValue: session.baseValue,
    targetFieldKeysByNodeId: session.targetFieldKeysByNodeId,
    value,
  };
  editor.selection.preview.notifyInteractionChanged();

  return true;
};

export const cancelSelectionColorChange = (editor: Editor) => {
  if (!editor.selectionColorPreviewState) {
    return;
  }

  editor.selectionColorPreviewState = null;
  editor.selection.preview.notifyInteractionChanged();
};

export const getSelectionColorPreviewValue = (
  editor: Editor,
  nodeId: string,
  fieldKey: string,
  currentValue: string
) => {
  const preview = editor.selectionColorPreviewState;

  if (!preview || currentValue !== preview.baseValue) {
    return currentValue;
  }

  if (!preview.targetFieldKeysByNodeId.get(nodeId)?.includes(fieldKey)) {
    return currentValue;
  }

  return preview.value;
};

export const isSelectionColorPreviewAffectingNode = (
  editor: Editor,
  nodeId: string
) => {
  return Boolean(
    editor.selectionColorPreviewState?.affectedNodeIds.has(nodeId)
  );
};

export const getSelectionColorPreviewForNode = (
  editor: Editor,
  nodeId: string
) => {
  const preview = editor.selectionColorPreviewState;

  if (!(preview && isSelectionColorPreviewAffectingNode(editor, nodeId))) {
    return null;
  }

  return {
    baseValue: preview.baseValue,
    value: preview.value,
  };
};
