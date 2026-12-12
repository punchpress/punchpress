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
