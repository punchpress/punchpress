import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import {
  createNodeMap,
  getNodeParentId,
  getTreeOrderedNodes,
  isGroupNode,
  isVectorNode,
} from "../../../nodes";

export const dedupeIds = (nodeIds: readonly string[]): string[] => {
  return [...new Set(nodeIds.filter(Boolean))];
};

export const cloneChildIdsByParent = (
  childIdsByParent: ReadonlyMap<string, readonly string[]>
): Map<string, string[]> => {
  return new Map(
    [...childIdsByParent.entries()].map(([parentId, childIds]) => [
      parentId,
      [...childIds],
    ])
  );
};

export const hasAncestor = (
  nodesById: ReadonlyMap<string, NodeDocument>,
  nodeId: string,
  ancestorId: string
) => {
  let node = nodesById.get(nodeId);

  while (node && getNodeParentId(node) !== ROOT_PARENT_ID) {
    if (getNodeParentId(node) === ancestorId) {
      return true;
    }

    node = nodesById.get(getNodeParentId(node));
  }

  return false;
};

export const rebuildNodesFromMaps = (
  nodesById: ReadonlyMap<string, NodeDocument>,
  childIdsByParent: ReadonlyMap<string, readonly string[]>
): NodeDocument[] => {
  return getTreeOrderedNodes(nodesById, childIdsByParent, ROOT_PARENT_ID);
};

const isRemovableWhenEmpty = (node: NodeDocument | null | undefined) => {
  return isGroupNode(node) || isVectorNode(node);
};

export const cleanupEmptyGroups = (
  nodes: readonly NodeDocument[]
): NodeDocument[] => {
  const nodesById = createNodeMap(nodes);
  const childCounts = new Map<string, number>();

  for (const node of nodes) {
    const parentId = getNodeParentId(node);
    childCounts.set(parentId, (childCounts.get(parentId) || 0) + 1);
  }

  const emptyNodes = nodes.filter(
    (node) => isRemovableWhenEmpty(node) && !childCounts.get(node.id)
  );
  const removedNodeIds = new Set<string>();

  while (emptyNodes.length > 0) {
    const node = emptyNodes.pop();
    if (!node) {
      continue;
    }

    removedNodeIds.add(node.id);

    const parentId = getNodeParentId(node);
    const remainingCount = (childCounts.get(parentId) || 0) - 1;
    const parentNode = nodesById.get(parentId);

    childCounts.set(parentId, remainingCount);

    if (
      remainingCount === 0 &&
      parentNode &&
      isRemovableWhenEmpty(parentNode)
    ) {
      emptyNodes.push(parentNode);
    }
  }

  return removedNodeIds.size === 0
    ? [...nodes]
    : nodes.filter((node) => !removedNodeIds.has(node.id));
};

export const getExistingNodeIds = (
  state: { nodes: readonly NodeDocument[] },
  nodeIds: readonly string[]
) => {
  const availableNodeIds = new Set(state.nodes.map((node) => node.id));

  return dedupeIds(nodeIds).filter((nodeId) => availableNodeIds.has(nodeId));
};

export const removeNodeSubtreesWithoutCleanup = (
  nodes: readonly NodeDocument[],
  nodeIds: readonly string[]
): NodeDocument[] => {
  if (nodeIds.length === 0) {
    return [...nodes];
  }

  const childIdsByParent = new Map<string, string[]>();

  for (const node of nodes) {
    const parentId = getNodeParentId(node);
    const siblings = childIdsByParent.get(parentId);

    if (siblings) {
      siblings.push(node.id);
    } else {
      childIdsByParent.set(parentId, [node.id]);
    }
  }

  const removedNodeIdSet = new Set<string>();
  const stack = [...nodeIds];

  while (stack.length > 0) {
    const currentId = stack.pop();

    if (!currentId || removedNodeIdSet.has(currentId)) {
      continue;
    }

    removedNodeIdSet.add(currentId);

    const children = childIdsByParent.get(currentId);

    if (children) {
      for (const childId of children) {
        stack.push(childId);
      }
    }
  }

  return nodes.filter((node) => !removedNodeIdSet.has(node.id));
};

export const removeNodeSubtrees = (
  nodes: readonly NodeDocument[],
  nodeIds: readonly string[]
): NodeDocument[] => {
  return cleanupEmptyGroups(removeNodeSubtreesWithoutCleanup(nodes, nodeIds));
};

export const getInsertedRootNodeIds = (nodes: readonly NodeDocument[]) => {
  const insertedNodeIds = new Set(nodes.map((node) => node.id));

  return nodes
    .filter((node) => !insertedNodeIds.has(node.parentId))
    .map((node) => node.id);
};
