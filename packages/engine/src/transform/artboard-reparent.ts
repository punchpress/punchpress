import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import { isArtboardNode } from "../nodes/node-tree";
import {
  convexPolygonsOverlap,
  getConvexHull,
} from "../primitives/convex-polygon";

// After a canvas move, a layer that left its artboard entirely moves onto the
// canvas, and a canvas layer that landed entirely inside an artboard joins it.
// A layer straddling an edge keeps its parent, so artboard content stays
// clipped while it is only partly out.
export const reparentAcrossArtboardEdges = (editor, nodeIds: string[]) => {
  // Bottom-most first, so layers moved together keep their stacking order.
  const paintOrder = new Map<string, number>(
    editor.nodes.map((node, index) => [node.id, index])
  );
  const orderedIds = [...nodeIds].sort(
    (a, b) => (paintOrder.get(a) ?? 0) - (paintOrder.get(b) ?? 0)
  );
  const movedOutIds = new Set<string>();

  for (const nodeId of orderedIds) {
    const node = editor.getNode(nodeId);

    if (!node || isArtboardNode(node)) {
      continue;
    }

    const parent = editor.getNode(node.parentId);
    const isOnCanvas = node.parentId === ROOT_PARENT_ID;

    if (!(isOnCanvas || isArtboardNode(parent))) {
      continue;
    }

    // The rotated outline, not the frame's unrotated box.
    const outline = getConvexHull(editor.getNodeWorldCorners(nodeId));
    const bounds = editor.getNodeWorldBounds(nodeId);

    if (!bounds) {
      continue;
    }

    if (!isOnCanvas && overlapsArtboard(editor, parent.id, outline)) {
      continue;
    }

    const target = getContainingArtboard(editor, bounds);

    if (target && target.id !== node.parentId) {
      editor.moveNodeToParent(nodeId, target.id, null);
    } else if (!(target || isOnCanvas)) {
      editor.moveNodeToParent(
        nodeId,
        ROOT_PARENT_ID,
        getRootIdAbove(editor, parent.id, movedOutIds)
      );
      movedOutIds.add(nodeId);
    }
  }
};

const getContainingArtboard = (editor, bounds) => {
  return (
    [...editor.nodes].reverse().find((candidate) => {
      return (
        isArtboardNode(candidate) &&
        editor.isNodeEffectivelyVisible(candidate.id) &&
        contains(getBounds(editor, candidate.id), bounds)
      );
    }) || null
  );
};

// The first canvas layer above the artboard that this pass did not move out,
// so layers land right on top of the artboard they left, in their own order,
// instead of jumping above unrelated canvas layers.
const getRootIdAbove = (
  editor,
  artboardId: string,
  movedOutIds: Set<string>
) => {
  const rootIds: string[] = editor.getChildNodeIds(ROOT_PARENT_ID);
  return (
    rootIds
      .slice(rootIds.indexOf(artboardId) + 1)
      .find((id) => !movedOutIds.has(id)) || null
  );
};

const getBounds = (editor, nodeId: string) => {
  return editor.getNodeWorldBounds(nodeId);
};

const contains = (outer, inner) => {
  return Boolean(
    outer &&
      inner.minX >= outer.minX &&
      inner.maxX <= outer.maxX &&
      inner.minY >= outer.minY &&
      inner.maxY <= outer.maxY
  );
};

const overlapsArtboard = (editor, artboardId: string, outline) => {
  const bounds = getBounds(editor, artboardId);

  return Boolean(
    bounds &&
      convexPolygonsOverlap(outline, [
        { x: bounds.minX, y: bounds.minY },
        { x: bounds.maxX, y: bounds.minY },
        { x: bounds.maxX, y: bounds.maxY },
        { x: bounds.minX, y: bounds.maxY },
      ])
  );
};
