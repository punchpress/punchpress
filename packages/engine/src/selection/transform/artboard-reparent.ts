import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  type Bounds,
  type BoundsEdges,
  convexPolygonsOverlap,
  getConvexHull,
  isArtboardNode,
  type Point,
} from "../../nodes";

export const reparentAcrossArtboardEdges = (
  editor: Editor,
  nodeIds: string[]
) => {
  const paintOrder = new Map<string, number>(
    editor.nodes.all.map((node: NodeDocument, index: number) => [
      node.id,
      index,
    ])
  );
  const orderedIds = [...nodeIds].sort(
    (a, b) => (paintOrder.get(a) ?? 0) - (paintOrder.get(b) ?? 0)
  );
  const movedOutIds = new Set<string>();

  for (const nodeId of orderedIds) {
    const node = editor.nodes.get(nodeId);

    if (!node || isArtboardNode(node)) {
      continue;
    }

    const parent = editor.nodes.get(node.parentId);
    const isOnCanvas = node.parentId === ROOT_PARENT_ID;

    if (!(isOnCanvas || isArtboardNode(parent))) {
      continue;
    }

    const outline = getConvexHull(editor.nodes.getWorldCorners(nodeId));
    const bounds = editor.nodes.getWorldBounds(nodeId);

    if (!bounds) {
      continue;
    }

    if (!isOnCanvas && parent && overlapsArtboard(editor, parent.id, outline)) {
      continue;
    }

    const target = getContainingArtboard(editor, bounds);

    if (target && target.id !== node.parentId) {
      editor.nodes.moveToParent(nodeId, target.id, null);
    } else if (!(target || isOnCanvas) && parent) {
      editor.nodes.moveToParent(
        nodeId,
        ROOT_PARENT_ID,
        getRootIdAbove(editor, parent.id, movedOutIds)
      );
      movedOutIds.add(nodeId);
    }
  }
};

const getContainingArtboard = (editor: Editor, bounds: Bounds) => {
  return (
    [...editor.nodes.all].reverse().find((candidate: NodeDocument) => {
      return (
        isArtboardNode(candidate) &&
        editor.nodes.isEffectivelyVisible(candidate.id) &&
        contains(getBounds(editor, candidate.id), bounds)
      );
    }) || null
  );
};

const getRootIdAbove = (
  editor: Editor,
  artboardId: string,
  movedOutIds: Set<string>
) => {
  const rootIds: string[] = editor.nodes.getChildIds(ROOT_PARENT_ID);
  return (
    rootIds
      .slice(rootIds.indexOf(artboardId) + 1)
      .find((id) => !movedOutIds.has(id)) || null
  );
};

const getBounds = (editor: Editor, nodeId: string) => {
  return editor.nodes.getWorldBounds(nodeId);
};

const contains = (
  outer: BoundsEdges | null | undefined,
  inner: BoundsEdges
) => {
  return Boolean(
    outer &&
    inner.minX >= outer.minX &&
    inner.maxX <= outer.maxX &&
    inner.minY >= outer.minY &&
    inner.maxY <= outer.maxY
  );
};

const overlapsArtboard = (
  editor: Editor,
  artboardId: string,
  outline: readonly Point[]
) => {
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
