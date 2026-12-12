import {
  type ArtboardNodeDocument,
  type EmptyNodeDocument,
  type GroupNodeDocument,
  type ImageNodeDocument,
  type NodeDocument,
  type PathNodeDocument,
  ROOT_PARENT_ID,
  type ShapeNodeDocument,
  type TextNodeDocument,
  type VectorContourDocument,
  type VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { LegacyVectorNodeWithContours } from "./node-capabilities-types";

export const isGroupNode = (
  node: NodeDocument | null | undefined
): node is GroupNodeDocument => {
  return node?.type === "group";
};

export const isEmptyNode = (
  node: NodeDocument | null | undefined
): node is EmptyNodeDocument => {
  return node?.type === "empty";
};

export const isArtboardNode = (
  node: NodeDocument | null | undefined
): node is ArtboardNodeDocument => {
  return node?.type === "artboard";
};

export const isTextNode = (
  node: NodeDocument | null | undefined
): node is TextNodeDocument => {
  return node?.type === "text";
};

export const isShapeNode = (
  node: NodeDocument | null | undefined
): node is ShapeNodeDocument => {
  return node?.type === "shape";
};

export const isImageNode = (
  node: NodeDocument | null | undefined
): node is ImageNodeDocument => {
  return node?.type === "image";
};

export const isVectorNode = (
  node: NodeDocument | null | undefined
): node is VectorNodeDocument => {
  return node?.type === "vector";
};

export const isPathNode = (
  node: NodeDocument | null | undefined
): node is PathNodeDocument => {
  return node?.type === "path";
};

export const hasEditableVectorContours = (
  node: NodeDocument | null | undefined
): node is VectorNodeDocument & {
  contours: readonly VectorContourDocument[];
} => {
  const vectorNode = isVectorNode(node)
    ? (node as LegacyVectorNodeWithContours)
    : null;
  return Boolean(
    vectorNode &&
    Array.isArray(vectorNode.contours) &&
    vectorNode.contours.length > 0
  );
};

export const isContainerNode = (
  node: NodeDocument | null | undefined
): node is ArtboardNodeDocument | GroupNodeDocument | VectorNodeDocument => {
  return isArtboardNode(node) || isGroupNode(node) || isVectorNode(node);
};

export const isContentContainerNode = (
  node: NodeDocument | null | undefined
): node is GroupNodeDocument | VectorNodeDocument => {
  return isGroupNode(node) || isVectorNode(node);
};

export const getNodeParentId = (
  node: { parentId?: string | null } | null | undefined
) => {
  return node?.parentId || ROOT_PARENT_ID;
};

export const createNodeMap = <TNode extends { id: string }>(
  nodes: readonly TNode[]
): Map<string, TNode> => {
  return new Map(nodes.map((node) => [node.id, node]));
};

export const getChildIdsByParent = (
  nodes: readonly { id: string; parentId?: string | null }[]
): Map<string, string[]> => {
  const childIdsByParent = new Map<string, string[]>();

  for (const node of nodes) {
    const parentId = getNodeParentId(node);
    const childIds = childIdsByParent.get(parentId) || [];
    childIds.push(node.id);
    childIdsByParent.set(parentId, childIds);
  }

  return childIdsByParent;
};

export const getChildNodeIds = (
  nodes: readonly { id: string; parentId?: string | null }[],
  parentId = ROOT_PARENT_ID
) => {
  return nodes
    .filter((node) => getNodeParentId(node) === parentId)
    .map((node) => node.id);
};

export const getChildNodes = <TNode extends { parentId?: string | null }>(
  nodes: readonly TNode[],
  parentId = ROOT_PARENT_ID
) => {
  return nodes.filter((node) => getNodeParentId(node) === parentId);
};

export const getAncestorNodeIds = (
  nodes: readonly { id: string; parentId?: string | null }[],
  nodeId: string
) => {
  const nodesById = createNodeMap(nodes);
  const ancestorIds: string[] = [];
  let currentNode = nodesById.get(nodeId) || null;

  while (currentNode && getNodeParentId(currentNode) !== ROOT_PARENT_ID) {
    const parentNode = nodesById.get(getNodeParentId(currentNode)) || null;
    if (!parentNode) {
      break;
    }

    ancestorIds.push(parentNode.id);
    currentNode = parentNode;
  }

  return ancestorIds;
};

export const isDescendantOf = (
  nodes: readonly { id: string; parentId?: string | null }[],
  nodeId: string | null | undefined,
  ancestorId: string | null | undefined
) => {
  if (!(nodeId && ancestorId) || nodeId === ancestorId) {
    return nodeId === ancestorId;
  }

  return getAncestorNodeIds(nodes, nodeId).includes(ancestorId);
};

export const getTreeScopeParentId = (
  focusedGroupId: string | null | undefined
) => {
  return focusedGroupId || ROOT_PARENT_ID;
};

export const getSubtreeNodeIds = (
  nodes: readonly { id: string; parentId?: string | null }[],
  nodeId: string
) => {
  const childIdsByParent = getChildIdsByParent(nodes);
  const subtreeNodeIds: string[] = [];

  const visit = (currentNodeId: string) => {
    subtreeNodeIds.push(currentNodeId);

    for (const childNodeId of childIdsByParent.get(currentNodeId) || []) {
      visit(childNodeId);
    }
  };

  visit(nodeId);

  return subtreeNodeIds;
};

export const getDescendantLeafNodeIds = (
  nodes: readonly NodeDocument[],
  nodeId: string
) => {
  const nodesById = createNodeMap(nodes);
  const descendantLeafNodeIds: string[] = [];

  for (const currentNodeId of getSubtreeNodeIds(nodes, nodeId)) {
    if (currentNodeId === nodeId) {
      continue;
    }

    const node = nodesById.get(currentNodeId);
    if (node && !isContainerNode(node)) {
      descendantLeafNodeIds.push(currentNodeId);
    }
  }

  return descendantLeafNodeIds;
};

// Preorder, siblings in their stored order, emitted into one accumulator.
export const getTreeOrderedNodes = <TNode>(
  nodesById: ReadonlyMap<string, TNode>,
  childIdsByParent: ReadonlyMap<string, readonly string[]>,
  parentId = ROOT_PARENT_ID
): TNode[] => {
  const orderedNodes: TNode[] = [];
  const visit = (currentParentId: string) => {
    for (const childId of childIdsByParent.get(currentParentId) || []) {
      const node = nodesById.get(childId);

      if (!node) {
        continue;
      }

      orderedNodes.push(node);
      visit(childId);
    }
  };

  visit(parentId);

  return orderedNodes;
};

export const rebuildTreeOrder = <
  TNode extends { id: string; parentId?: string | null },
>(
  nodes: readonly TNode[]
): TNode[] => {
  return getTreeOrderedNodes(createNodeMap(nodes), getChildIdsByParent(nodes));
};
