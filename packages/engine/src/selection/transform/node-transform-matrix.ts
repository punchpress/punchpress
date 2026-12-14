import { getNodeLocalMatrix, getTransformedBounds } from "../../affine-matrix";
import type { Editor } from "../../editor";
import { type Bounds, isContainerNode } from "../../nodes";
import type { BaseNodeWithBBox } from "./transform-session-types";

export {
  type AffineMatrix,
  applyMatrixToPoint,
  getMatrixRotation,
  getNodeLocalMatrix,
  getTransformedBounds,
  IDENTITY_MATRIX,
  invertMatrix,
  multiplyMatrix,
} from "../../affine-matrix";

const unionBounds = (
  left: Bounds | null,
  right: Bounds | null
): Bounds | null => {
  if (!left) {
    return right;
  }

  if (!right) {
    return left;
  }

  const minX = Math.min(left.minX, right.minX);
  const minY = Math.min(left.minY, right.minY);
  const maxX = Math.max(left.maxX, right.maxX);
  const maxY = Math.max(left.maxY, right.maxY);

  return {
    height: maxY - minY,
    maxX,
    maxY,
    minX,
    minY,
    width: maxX - minX,
  };
};

export const getNodeLocalTransformBounds = (
  editor: Editor,
  nodeId: string,
  baseNodes: Map<string, BaseNodeWithBBox> | null = null,
  visitedNodeIds = new Set<string>()
): Bounds | null => {
  if (visitedNodeIds.has(nodeId)) {
    return null;
  }

  const baseNode = baseNodes?.get(nodeId);
  const node = baseNode || editor.nodes.get(nodeId);

  if (!node) {
    return null;
  }

  if (!isContainerNode(node)) {
    return (
      baseNode?.bbox ||
      editor.nodes.getTransformBounds(nodeId) ||
      editor.nodes.getRenderGeometry(nodeId)?.bbox ||
      null
    );
  }

  visitedNodeIds.add(nodeId);

  const bounds = editor.nodes
    .getChildIds(nodeId)
    .reduce((currentBounds: Bounds | null, childId: string) => {
      const childNode = baseNodes?.get(childId) || editor.nodes.get(childId);
      const childBounds = getNodeLocalTransformBounds(
        editor,
        childId,
        baseNodes,
        visitedNodeIds
      );

      if (!(childNode && childBounds)) {
        return currentBounds;
      }

      return unionBounds(
        currentBounds,
        getTransformedBounds(
          getNodeLocalMatrix(childNode, childBounds),
          childBounds
        )
      );
    }, null);

  visitedNodeIds.delete(nodeId);
  return bounds;
};
