import type { Editor } from "../../editor";
import { isArtboardNode } from "../node-tree";
import type { BoundsEdges, Point } from "../primitives/geometry-types";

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
    [...editor.nodes.all].reverse().find((node) => {
      if (
        !isArtboardNode(node) ||
        excludedNodeIds.has(node.id) ||
        !editor.nodes.isEffectivelyVisible(node.id)
      ) {
        return false;
      }

      return containsPoint(editor.nodes.getWorldBounds(node.id), point);
    }) || null
  );
};
