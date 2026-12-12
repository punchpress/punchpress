import { carryMasks, flipAbout } from "../masks/mask-rebase";
import { isArtboardNode } from "../nodes/node-tree";
import {
  getNodeRotation,
  getNodeScaleX,
  getNodeScaleY,
} from "../nodes/text/model";
import { round } from "../primitives/math";
import {
  getLocalBoundsCenter,
  getNodeRotationCenter,
} from "../primitives/rotation";
import { getUnionSnapBounds } from "../snapping/snap-targets";

export type FlipAxis = "horizontal" | "vertical";

export const canFlip = (editor, nodeIds = editor.selectedNodeIds) => {
  return getFlipNodeIds(editor, nodeIds).length > 0;
};

/**
 * Mirrors the selection across its center. Each object keeps its geometry and
 * gains a negative scale on the flipped axis, so the flip is reversible.
 */
export const flipSelection = (
  editor,
  axis: FlipAxis,
  nodeIds = editor.selectedNodeIds
) => {
  const requestedNodeIds = nodeIds.filter((nodeId) => {
    return !isArtboardNode(editor.getNode(nodeId));
  });
  const flipNodeIds = getFlipNodeIds(editor, requestedNodeIds);
  const pivotBounds = getUnionSnapBounds(editor, requestedNodeIds);

  if (!(flipNodeIds.length > 0 && pivotBounds)) {
    return [];
  }

  const pivot = {
    x: (pivotBounds.minX + pivotBounds.maxX) / 2,
    y: (pivotBounds.minY + pivotBounds.maxY) / 2,
  };
  const updates = new Map(
    flipNodeIds.map((nodeId) => [
      nodeId,
      getFlippedTransform(editor, nodeId, axis, pivot),
    ])
  );

  editor.run(() => {
    editor.updateNodes(flipNodeIds, (node) => {
      const transform = updates.get(node.id);
      return transform ? { transform } : node;
    });
    carryMasks(editor, requestedNodeIds, flipAbout(pivot, axis));
  });

  return flipNodeIds;
};

const getFlipNodeIds = (editor, nodeIds: string[]) => {
  return editor
    .getEffectiveSelectionNodeIds(
      nodeIds.filter((nodeId) => !isArtboardNode(editor.getNode(nodeId)))
    )
    .filter((nodeId) => {
      const node = editor.getNode(nodeId);
      return (
        node && !isArtboardNode(node) && editor.getNodeTransformBounds(nodeId)
      );
    });
};

const getFlippedTransform = (editor, nodeId: string, axis: FlipAxis, pivot) => {
  const node = editor.getNode(nodeId);
  const bounds = editor.getNodeTransformBounds(nodeId);
  const center = getNodeRotationCenter(node, bounds);
  const localCenter = getLocalBoundsCenter(bounds);
  const rotation = getNodeRotation(node) || 0;
  const isHorizontal = axis === "horizontal";
  const nextCenter = {
    x: isHorizontal ? pivot.x * 2 - center.x : center.x,
    y: isHorizontal ? center.y : pivot.y * 2 - center.y,
  };

  return {
    rotation: rotation ? -rotation : 0,
    scaleX: (getNodeScaleX(node) ?? 1) * (isHorizontal ? -1 : 1),
    scaleY: (getNodeScaleY(node) ?? 1) * (isHorizontal ? 1 : -1),
    x: round(nextCenter.x - localCenter.x, 2),
    y: round(nextCenter.y - localCenter.y, 2),
  };
};
