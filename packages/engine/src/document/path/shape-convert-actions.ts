import type { Editor } from "../../editor";
import { createPathNodeFromShape } from "../../nodes";

const getConvertibleShapeNode = (
  editor: Editor,
  nodeId: string | null | undefined
) => {
  const node = nodeId ? editor.nodes.get(nodeId) : null;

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
  nodeId: string | null = editor.selection.id
) => {
  if (!(nodeId && canConvertShapeToPath(editor, nodeId))) {
    return false;
  }

  editor.tools.textEditing.finishIfNeeded();
  editor.tools.pathEditing.stop();

  const node = getConvertibleShapeNode(editor, nodeId);
  const pathNode = node ? createPathNodeFromShape(node) : null;

  if (!pathNode) {
    return false;
  }

  editor.run(() => {
    editor.getState().replaceNodeBlocks([nodeId], [pathNode]);
    editor.selection.set([pathNode.id]);
  });

  return true;
};
