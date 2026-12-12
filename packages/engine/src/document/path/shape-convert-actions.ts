import type { Editor } from "../../editor";
import { createPathNodeFromShape } from "../../nodes/shape/shape-engine";
import { finishEditingIfNeeded } from "../../tools/editing/editing-actions";

const getConvertibleShapeNode = (
  editor: Editor,
  nodeId: string | null | undefined
) => {
  const node = nodeId ? editor.getNode(nodeId) : null;

  return node?.type === "shape" ? node : null;
};

export const canConvertShapeToPath = (
  editor: Editor,
  nodeId: string | null | undefined
) => {
  const node = getConvertibleShapeNode(editor, nodeId);

  return Boolean(node && createPathNodeFromShape(node));
};

export const convertShapeToPath = (
  editor: Editor,
  nodeId: string | null = editor.selectedNodeId
) => {
  if (!(nodeId && canConvertShapeToPath(editor, nodeId))) {
    return false;
  }

  finishEditingIfNeeded(editor);
  editor.stopPathEditing();

  const node = getConvertibleShapeNode(editor, nodeId);
  const pathNode = node ? createPathNodeFromShape(node) : null;

  if (!pathNode) {
    return false;
  }

  editor.run(() => {
    editor.getState().replaceNodeBlocks([nodeId], [pathNode]);
    editor.setSelectedNodes([pathNode.id]);
  });

  return true;
};
