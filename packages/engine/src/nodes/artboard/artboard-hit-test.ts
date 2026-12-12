import type { Editor } from "../../editor";
import type { BoundsEdges, Point } from "../../primitives/geometry-types";
import { isArtboardNode } from "../node-tree";

export const containsPoint = (
  bounds: BoundsEdges | null | undefined,
  point: Point | null | undefined
) => {
  return Boolean(
    bounds &&
    point &&
    point.x >= bounds.minX &&
    point.x <= bounds.maxX &&
    point.y >= bounds.minY &&
    point.y <= bounds.maxY
  );
};

export const getTopmostArtboardAtPoint = (
  editor: Editor,
  point: Point,
  excludedNodeIds: ReadonlySet<string> = new Set()
) => {
  return (
    [...editor.nodes].reverse().find((node) => {
      if (
        !isArtboardNode(node) ||
        excludedNodeIds.has(node.id) ||
        !editor.isNodeEffectivelyVisible(node.id)
      ) {
        return false;
      }

      return containsPoint(editor.getNodeWorldBounds(node.id), point);
    }) || null
  );
};
