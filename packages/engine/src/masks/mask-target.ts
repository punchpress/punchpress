// Which part of a layer Brush, Eraser, and path tools edit, and whose mask is
// shown alone. Both are session state: they never save or enter undo.

export type MaskPart = "content" | "mask" | "vectorMask";

export interface MaskTarget {
  nodeId: string;
  part: MaskPart;
}

const MASKABLE_TYPES = new Set([
  "group",
  "image",
  "path",
  "shape",
  "text",
  "vector",
]);

// Paths inside a vector are drawn by the vector, so the vector takes the mask.
export const isMaskableNode = (editor, node) =>
  Boolean(
    node &&
      MASKABLE_TYPES.has(node.type) &&
      editor.getNode(node.parentId)?.type !== "vector"
  );

export const getMaskableNode = (editor, nodeId = editor.activeLayerId) => {
  const node = nodeId ? editor.getNode(nodeId) : null;

  return isMaskableNode(editor, node) ? node : null;
};

const hasPart = (node, part: MaskPart) =>
  part === "content" || Boolean(node?.[part]);

// The active layer's edit target; a stored target on another layer, or on a
// mask that no longer exists, falls back to the layer's content.
export const getMaskTarget = (editor): MaskTarget | null => {
  const nodeId = editor.activeLayerId;

  if (!nodeId) {
    return null;
  }

  const stored = editor.getState().maskTarget as MaskTarget | null;
  const node = editor.getNode(nodeId);

  return stored?.nodeId === nodeId && hasPart(node, stored.part)
    ? stored
    : { nodeId, part: "content" };
};

export const editMask = (
  editor,
  part: MaskPart,
  nodeId = editor.activeLayerId
) => {
  const node = getMaskableNode(editor, nodeId);

  if (!(node && hasPart(node, part))) {
    return false;
  }

  if (editor.activeLayerId !== node.id) {
    editor.select(node.id);
  }

  editor.getState().setMaskTarget({ nodeId: node.id, part });
  return true;
};

export const getMaskView = (editor): string | null => {
  const nodeId = editor.getState().maskView as string | null;

  return nodeId && editor.getNode(nodeId)?.mask ? nodeId : null;
};

export const viewMask = (editor, nodeId: string | null) => {
  if (nodeId !== null && !editor.getNode(nodeId)?.mask) {
    return false;
  }

  editor.getState().setMaskView(nodeId);
  return true;
};
