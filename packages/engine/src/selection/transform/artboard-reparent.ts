import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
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
  if (nodeIds.length === 0) {
    return;
  }

  const allNodes = editor.nodes.all;
  const visibleArtboards: Array<{ bounds: Bounds; id: string }> = [];

  for (let index = allNodes.length - 1; index >= 0; index -= 1) {
    const candidate = allNodes[index];

    if (
      isArtboardNode(candidate) &&
      editor.nodes.isEffectivelyVisible(candidate.id)
    ) {
      const bounds = getBounds(editor, candidate.id);

      if (bounds) {
        visibleArtboards.push({ bounds, id: candidate.id });
      }
    }
  }

  const candidateIds: string[] = [];
  let hasArtboardChild = false;

  for (const nodeId of nodeIds) {
    const node = editor.nodes.get(nodeId);

    if (!node || isArtboardNode(node)) {
      continue;
    }

    if (node.parentId === ROOT_PARENT_ID) {
      candidateIds.push(nodeId);
    } else if (isArtboardNode(editor.nodes.get(node.parentId))) {
      hasArtboardChild = true;
      candidateIds.push(nodeId);
    }
  }

  if (
    candidateIds.length === 0 ||
    (visibleArtboards.length === 0 && !hasArtboardChild)
  ) {
    return;
  }

  const paintOrder = new Map<string, number>();

  for (let index = 0; index < allNodes.length; index += 1) {
    paintOrder.set(allNodes[index].id, index);
  }

  const orderedIds = candidateIds.sort(
    (a, b) => (paintOrder.get(a) ?? 0) - (paintOrder.get(b) ?? 0)
  );
  const movedOutIds = new Set<string>();

  editor.run(() => {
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

      const bounds = editor.nodes.getWorldBounds(nodeId);

      if (!bounds) {
        continue;
      }

      if (!isOnCanvas && parent) {
        const outline = getConvexHull(editor.nodes.getWorldCorners(nodeId));

        if (overlapsArtboard(editor, parent.id, outline)) {
          continue;
        }
      }

      const target = getContainingArtboard(visibleArtboards, bounds);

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
  });
};

const getContainingArtboard = (
  visibleArtboards: readonly { bounds: Bounds; id: string }[],
  bounds: Bounds
) => {
  for (const candidate of visibleArtboards) {
    if (contains(candidate.bounds, bounds)) {
      return candidate;
    }
  }

  return null;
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
