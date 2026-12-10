import {
  getMaskableNode,
  getMaskTarget,
  getMaskView,
  type MaskPart,
} from "./mask-target";

type MaskStatus = "disabled" | "enabled" | null;

// What a layer row and the Masks section show for one layer. Flat, so
// shallow-compared subscriptions skip unchanged rows.
export interface LayerMaskState {
  clip: "base" | "clipped" | null;
  editPart: MaskPart | null;
  mask: MaskStatus;
  maskLinked: boolean;
  maskViewed: boolean;
  vectorMask: MaskStatus;
  vectorMaskLinked: boolean;
}

export const getLayerMaskState = (
  editor,
  nodeId: string
): LayerMaskState | null => {
  const node = getMaskableNode(editor, nodeId);

  if (!node) {
    return null;
  }

  const target = getMaskTarget(editor);

  return {
    clip: getClipRole(editor, node),
    editPart: target?.nodeId === node.id ? target.part : null,
    mask: getStatus(node.mask),
    maskLinked: Boolean(node.mask?.linked),
    maskViewed: getMaskView(editor) === node.id,
    vectorMask: getStatus(node.vectorMask),
    vectorMaskLinked: Boolean(node.vectorMask?.linked),
  };
};

const getStatus = (mask): MaskStatus => {
  if (!mask) {
    return null;
  }

  return mask.enabled ? "enabled" : "disabled";
};

// Mirrors `getPaintUnits`: a clipped layer clips only when the run of
// clipped siblings below it ends on a base that is not an artboard.
const getClipRole = (editor, node): LayerMaskState["clip"] => {
  const siblingIds = editor.getChildNodeIds(node.parentId);
  const index =
    editor.nodeTree.getLayerMeta(editor.nodes, node.id)?.siblingIndex ?? -1;
  const getSibling = (siblingIndex: number) =>
    editor.getNode(siblingIds[siblingIndex]);

  if (!node.clipped) {
    return getSibling(index + 1)?.clipped ? "base" : null;
  }

  for (let below = index - 1; below >= 0; below -= 1) {
    const sibling = getSibling(below);

    if (!sibling?.clipped) {
      return sibling && sibling.type !== "artboard" ? "clipped" : null;
    }
  }

  return null;
};
