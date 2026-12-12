import type { LayerMaskDocument, NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { multiplyMatrix } from "../../selection/transform/node-transform-matrix";
import { translation } from "./mask-rebase";
import { fromMatrixArray, toMatrixArray } from "./mask-space";
import { getMaskTarget, type MaskableNode, type MaskPart } from "./mask-target";

export interface MovableMask {
  nodeId: string;
  part: Exclude<MaskPart, "content">;
  placement: NonNullable<LayerMaskDocument["placement"]>;
}

// What the move tool moves instead of the selection, as in Photoshop: the
// active layer's targeted mask when it is unlinked from the layer.
export const getMovableMask = (
  editor: Editor,
  nodeIds: readonly string[]
): MovableMask | null => {
  const target = getMaskTarget(editor);

  if (
    !target ||
    target.part === "content" ||
    nodeIds.length !== 1 ||
    nodeIds[0] !== target.nodeId
  ) {
    return null;
  }

  return getUnlinkedMask(editor.getNode(target.nodeId), target.part);
};

// Moves a layer's unlinked mask by `delta` in the document, leaving the
// layer: the targeted mask, else its pixel mask, else its vector mask.
// Linked masks move only with their layer.
export const moveMask = (
  editor: Editor,
  delta: { x: number; y: number },
  nodeId: string | null | undefined = editor.activeLayerId
) => {
  const node = nodeId ? editor.getNode(nodeId) : null;
  const target = getMaskTarget(editor);
  const parts: MovableMask["part"][] =
    target?.nodeId === nodeId && target.part !== "content"
      ? [target.part]
      : ["mask", "vectorMask"];
  const movable = parts
    .map((part) => getUnlinkedMask(node, part))
    .find(Boolean);

  if (!movable || (delta.x === 0 && delta.y === 0)) {
    return false;
  }

  editor.run(() => placeMovedMask(editor, movable, delta));
  return true;
};

// Puts the mask `delta` away from where `movable` captured it, so drag
// previews can rewrite it every frame from the same start.
export const placeMovedMask = (
  editor: Editor,
  movable: MovableMask,
  delta: { x: number; y: number }
) => {
  const placement = toMatrixArray(
    multiplyMatrix(
      translation(delta.x, delta.y),
      fromMatrixArray(movable.placement)
    )
  );

  editor.getState().updateNodeById(movable.nodeId, (node: NodeDocument) => {
    const maskable = node as MaskableNode;
    return {
      ...node,
      [movable.part]: { ...maskable[movable.part], placement },
    };
  });
};

const getUnlinkedMask = (
  node: NodeDocument | null | undefined,
  part: MovableMask["part"]
): MovableMask | null => {
  const mask = (node as MaskableNode | null | undefined)?.[part];

  return node && mask && !mask.linked && mask.placement
    ? { nodeId: node.id, part, placement: mask.placement }
    : null;
};
