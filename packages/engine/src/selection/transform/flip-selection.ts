import type { NodeDocument } from "@punchpress/punch-schema";
import { carryMasks, flipAbout } from "../../appearance";
import type { Editor } from "../../editor";
import { round } from "../../math";
import {
  getLocalBoundsCenter,
  getNodeRotation,
  getNodeRotationCenter,
  getNodeScaleX,
  getNodeScaleY,
  isArtboardNode,
  type Point,
} from "../../nodes";
import { getUnionSnapBounds } from "../snapping/snap-targets";

export type FlipAxis = "horizontal" | "vertical";

export const canFlip = (
  editor: Editor,
  nodeIds: string[] = editor.selection.ids
) => {
  return getFlipNodeIds(editor, nodeIds).length > 0;
};

export const flipSelection = (
  editor: Editor,
  axis: FlipAxis,
  nodeIds: string[] = editor.selection.ids
) => {
  const requestedNodeIds = nodeIds.filter((nodeId) => {
    return !isArtboardNode(editor.nodes.get(nodeId));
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
    editor.nodes.updateMany(flipNodeIds, (node: NodeDocument) => {
      const transform = updates.get(node.id);
      return transform ? { transform } : node;
    });
    carryMasks(editor, requestedNodeIds, flipAbout(pivot, axis));
  });

  return flipNodeIds;
};

const getFlipNodeIds = (editor: Editor, nodeIds: string[]): string[] => {
  return editor.nodes
    .getEffectiveSelectionIds(
      nodeIds.filter((nodeId) => !isArtboardNode(editor.nodes.get(nodeId)))
    )
    .filter((nodeId: string) => {
      const node = editor.nodes.get(nodeId);
      return Boolean(
        node && !isArtboardNode(node) && editor.nodes.getTransformBounds(nodeId)
      );
    });
};

const getFlippedTransform = (
  editor: Editor,
  nodeId: string,
  axis: FlipAxis,
  pivot: Point
) => {
  const node = editor.nodes.get(nodeId);
  const bounds = editor.nodes.getTransformBounds(nodeId);
  if (!(node && bounds && "transform" in node)) {
    return null;
  }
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
