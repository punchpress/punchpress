import type {
  NodeDocument,
  PathNodeDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  getVectorChildPathNodes,
  getVectorPathComposition,
  type Point,
} from "../nodes";
import { isComposedVectorPaintedAt, isNodePaintedAt } from "./painted-hit-test";
import { isNodeExposedAtPoint } from "./pick-visibility";

type SelectionPressIntent = "drag" | "exit-path-editing";

export const getSelectionPressIntent = (
  editor: Editor,
  point: Point
): SelectionPressIntent => {
  if (editor.tools.pathEditing.nodeId && !isSelectionInkHit(editor, point)) {
    return "exit-path-editing";
  }

  return "drag";
};

export const clickInsideSelection = (
  editor: Editor,
  point: Point,
  { shiftKey = false }: { shiftKey?: boolean } = {}
) => {
  if (editor.tools.pathEditing.nodeId) {
    return false;
  }

  const targetNodeId = getSelectableNodeIdAtPoint(editor, point);

  if (!targetNodeId) {
    return false;
  }

  if (shiftKey) {
    editor.selection.toggle(targetNodeId);
    return true;
  }

  if (
    editor.selection.ids.length === 1 &&
    editor.selection.ids[0] === targetNodeId
  ) {
    return false;
  }

  editor.selection.select(targetNodeId);
  return true;
};

const getSelectableNodeIdAtPoint = (editor: Editor, point: Point) => {
  const hitNodeId =
    findPaintedNodeIdAtPoint(editor, point) ||
    findBoundsNodeIdAtPoint(editor, point);

  return hitNodeId
    ? editor.nodes.getSelectionTargetId(hitNodeId) || hitNodeId
    : null;
};

export const findPaintedNodeIdAtPoint = (
  editor: Editor,
  point: Point
): string | null => {
  const nodes = editor.nodes.all;

  for (let index = nodes.length - 1; index >= 0; index -= 1) {
    const node = nodes[index];

    if (
      node.type === "group" ||
      node.type === "artboard" ||
      editor.nodes.get(node.parentId)?.type === "vector" ||
      !isNodeExposedAtPoint(editor, node.id, point)
    ) {
      continue;
    }

    if (node.type !== "vector") {
      if (isNodePaintedAt(editor, node.id, point)) {
        return node.id;
      }

      continue;
    }

    if (!isDrilledVector(editor, node)) {
      if (isUndrilledVectorHit(editor, node, point)) {
        return node.id;
      }

      continue;
    }

    const childHitNodeId = getVectorChildPathNodes(editor, node.id)
      .reverse()
      .find((pathNode) => isVisibleChildPaintedAt(editor, pathNode, point))?.id;

    if (childHitNodeId) {
      return childHitNodeId;
    }
  }

  return null;
};

export const canPickNodeAtPoint = (
  editor: Editor,
  nodeId: string,
  point: Point
) => {
  if (!isNodeExposedAtPoint(editor, nodeId, point)) return false;

  const node = editor.nodes.get(nodeId);
  const vector = node?.type === "path" ? editor.nodes.get(node.parentId) : node;
  if (
    vector?.type !== "vector" ||
    getVectorPathComposition(vector) === "independent" ||
    editor.tools.active === "node" ||
    editor.tools.pathEditing.nodeId ||
    isDrilledVector(editor, vector)
  ) {
    return true;
  }
  return isComposedVectorPaintedAt(editor, vector.id, point);
};

export const findBoundsNodeIdAtPoint = (
  editor: Editor,
  point: Point
): string | null => {
  const nodes = editor.nodes.all;

  for (let index = nodes.length - 1; index >= 0; index -= 1) {
    const node = nodes[index];
    const parentNode = editor.nodes.get(node.parentId);

    if (
      node.type === "group" ||
      node.type === "artboard" ||
      (parentNode?.type === "vector" && !isDrilledVector(editor, parentNode)) ||
      (node.type === "vector" && isDrilledVector(editor, node)) ||
      !canPickNodeAtPoint(editor, node.id, point)
    ) {
      continue;
    }

    if (editor.nodes.hitTestPoint(node.id, point, { box: true })) {
      return node.id;
    }
  }

  return null;
};

const isUndrilledVectorHit = (
  editor: Editor,
  vectorNode: VectorNodeDocument,
  point: Point
) => {
  if (getVectorPathComposition(vectorNode) === "independent") {
    return getVectorChildPathNodes(editor, vectorNode.id).some((pathNode) =>
      isVisibleChildPaintedAt(editor, pathNode, point)
    );
  }

  return isComposedVectorPaintedAt(editor, vectorNode.id, point);
};

const isVisibleChildPaintedAt = (
  editor: Editor,
  pathNode: PathNodeDocument,
  point: Point
) => {
  return (
    !editor.nodes.isLocked(pathNode.id) &&
    editor.nodes.isEffectivelyVisible(pathNode.id) &&
    !(typeof pathNode.opacity === "number" && pathNode.opacity <= 0) &&
    isNodePaintedAt(editor, pathNode.id, point)
  );
};

const isDrilledVector = (editor: Editor, node: NodeDocument) => {
  const focusedGroupId = editor.selection.focusedGroupId;

  return (
    node.type === "vector" &&
    Boolean(focusedGroupId) &&
    (focusedGroupId === node.id ||
      editor.nodes.isDescendantOf(node.id, focusedGroupId) ||
      editor.nodes.isDescendantOf(focusedGroupId, node.id))
  );
};

const isSelectionInkHit = (editor: Editor, point: Point) => {
  return editor.selection.ids.some((nodeId: string) => {
    if (isNodePaintedAt(editor, nodeId, point)) {
      return true;
    }

    return editor.nodes
      .getDescendantLeafIds(nodeId)
      .some((leafNodeId: string) => {
        return (
          editor.nodes.isEffectivelyVisible(leafNodeId) &&
          isNodePaintedAt(editor, leafNodeId, point)
        );
      });
  });
};
