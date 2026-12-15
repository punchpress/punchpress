import type { Editor } from "../../editor";
import {
  getMaskableNode,
  getMaskTarget,
  getMaskView,
  type MaskableNode,
  type MaskPart,
} from "./mask-target";

type MaskStatus = "disabled" | "enabled" | null;

export interface LayerMaskState {
  clip: "base" | "clipped" | null;
  clipBaseId?: string;
  editPart: MaskPart | null;
  mask: MaskStatus;
  maskLinked: boolean;
  maskViewed: boolean;
  vectorMask: MaskStatus;
  vectorMaskLinked: boolean;
}

export const getLayerMaskState = (
  editor: Editor,
  nodeId: string
): LayerMaskState | null => {
  const node = getMaskableNode(editor, nodeId);

  if (!node) {
    return null;
  }

  const target = getMaskTarget(editor);

  return {
    ...getClipRole(editor, node),
    editPart: target?.nodeId === node.id ? target.part : null,
    mask: getStatus(node.mask),
    maskLinked: Boolean(node.mask?.linked),
    maskViewed: getMaskView(editor) === node.id,
    vectorMask: getStatus(node.vectorMask),
    vectorMaskLinked: Boolean(node.vectorMask?.linked),
  };
};

const getStatus = (
  mask: { enabled: boolean } | null | undefined
): MaskStatus => {
  if (!mask) {
    return null;
  }

  return mask.enabled ? "enabled" : "disabled";
};

const getClipRole = (
  editor: Editor,
  node: MaskableNode
): Pick<LayerMaskState, "clip" | "clipBaseId"> => {
  const siblingIds = editor.nodes.getChildIds(node.parentId);
  const index =
    editor.nodeTree.getLayerMeta(editor.nodes.all, node.id)?.siblingIndex ?? -1;
  const getSibling = (siblingIndex: number) =>
    editor.nodes.get(siblingIds[siblingIndex]);

  const above = getSibling(index + 1);
  if (!node.clipped) {
    return {
      clip: above && "clipped" in above && above.clipped ? "base" : null,
    };
  }

  for (let below = index - 1; below >= 0; below -= 1) {
    const sibling = getSibling(below);

    if (!(sibling && "clipped" in sibling && sibling.clipped)) {
      return sibling && sibling.type !== "artboard"
        ? { clip: "clipped", clipBaseId: sibling.id }
        : { clip: null };
    }
  }

  return { clip: null };
};
