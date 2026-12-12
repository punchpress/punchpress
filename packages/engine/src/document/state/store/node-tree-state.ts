import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import {
  createDefaultGroupNode,
  getNextGroupName,
} from "../../../nodes/group/model";
import {
  createNodeMap,
  getChildIdsByParent,
  getNodeParentId,
  isArtboardNode,
  isContainerNode,
  isGroupNode,
} from "../../../nodes/node-tree";
import type { EditorStorePatch, EditorStoreState } from "./editor-store-types";
import {
  cleanupEmptyGroups,
  cloneChildIdsByParent,
  dedupeIds,
  getExistingNodeIds,
  getInsertedRootNodeIds,
  hasAncestor,
  rebuildNodesFromMaps,
  removeNodeSubtrees,
  removeNodeSubtreesWithoutCleanup,
} from "./node-tree-state-helpers";

type TreeStateSlice = Pick<
  EditorStoreState,
  "activeLayerId" | "focusedGroupId" | "nodes" | "selectedNodeIds"
>;

export const getActiveLayerIdAfterDeletion = (
  state: Pick<EditorStoreState, "activeLayerId" | "nodes">,
  nextNodes: readonly NodeDocument[]
): string | null => {
  const nextNodeIds = new Set(nextNodes.map((node) => node.id));

  if (state.activeLayerId && nextNodeIds.has(state.activeLayerId)) {
    return state.activeLayerId;
  }

  const nodesById = createNodeMap(state.nodes);
  const childIdsByParent = getChildIdsByParent(state.nodes);
  let deletedNodeId = state.activeLayerId;

  while (deletedNodeId) {
    const deletedNode = nodesById.get(deletedNodeId);
    if (!deletedNode) {
      break;
    }

    const parentId = getNodeParentId(deletedNode);
    const siblingIds = childIdsByParent.get(parentId) || [];
    const deletedIndex = siblingIds.indexOf(deletedNodeId);
    const nearestSiblingId = siblingIds
      .filter((nodeId) => nextNodeIds.has(nodeId))
      .sort((firstId, secondId) => {
        const firstIndex = siblingIds.indexOf(firstId);
        const secondIndex = siblingIds.indexOf(secondId);
        const distanceDelta =
          Math.abs(firstIndex - deletedIndex) -
          Math.abs(secondIndex - deletedIndex);

        return distanceDelta || secondIndex - firstIndex;
      })[0];

    if (nearestSiblingId) {
      return nearestSiblingId;
    }

    if (parentId !== ROOT_PARENT_ID && nextNodeIds.has(parentId)) {
      return parentId;
    }

    deletedNodeId = parentId === ROOT_PARENT_ID ? null : parentId;
  }

  return nextNodes.at(-1)?.id || null;
};

export const deleteNodeTreeState = (
  state: TreeStateSlice,
  nodeIds: readonly string[]
): EditorStorePatch => {
  const nextNodes = removeNodeSubtrees(state.nodes, dedupeIds(nodeIds));
  const nextNodeIds = new Set(nextNodes.map((node) => node.id));

  return {
    activeLayerId: getActiveLayerIdAfterDeletion(state, nextNodes),
    focusedGroupId:
      state.focusedGroupId && nextNodeIds.has(state.focusedGroupId)
        ? state.focusedGroupId
        : null,
    nodes: nextNodes,
    selectedNodeIds: state.selectedNodeIds.filter((nodeId) =>
      nextNodeIds.has(nodeId)
    ),
  };
};

export const groupNodeTreeState = (
  state: Pick<EditorStoreState, "nodes">,
  nodeIds: readonly string[]
): EditorStorePatch => {
  const selectedNodeIds = getExistingNodeIds(state, nodeIds);

  if (selectedNodeIds.length < 2) {
    return {};
  }

  const nodesById = createNodeMap(state.nodes);
  const firstNode = nodesById.get(selectedNodeIds[0]);
  if (!firstNode) {
    return {};
  }

  const parentId = getNodeParentId(firstNode);
  if (
    !selectedNodeIds.every((nodeId) => {
      return getNodeParentId(nodesById.get(nodeId)) === parentId;
    })
  ) {
    return {};
  }

  const childIdsByParent = cloneChildIdsByParent(
    getChildIdsByParent(state.nodes)
  );
  const siblingIds = [...(childIdsByParent.get(parentId) || [])];
  const groupNode = createDefaultGroupNode(getNextGroupName(state.nodes));
  groupNode.parentId = parentId;

  const selectedSet = new Set(selectedNodeIds);
  const firstSelectedIndex = siblingIds.findIndex((childId) =>
    selectedSet.has(childId)
  );

  if (firstSelectedIndex < 0) {
    return {};
  }

  childIdsByParent.set(
    parentId,
    siblingIds.flatMap((childId, index) => {
      if (index !== firstSelectedIndex) {
        return selectedSet.has(childId) ? [] : [childId];
      }

      return [groupNode.id];
    })
  );
  childIdsByParent.set(
    groupNode.id,
    siblingIds.filter((childId) => selectedSet.has(childId))
  );

  for (const childNodeId of selectedNodeIds) {
    const childNode = nodesById.get(childNodeId);
    if (!childNode) {
      continue;
    }

    nodesById.set(childNodeId, {
      ...childNode,
      parentId: groupNode.id,
    });
  }

  nodesById.set(groupNode.id, groupNode);

  return {
    nodes: rebuildNodesFromMaps(nodesById, childIdsByParent),
    selectedNodeIds: [groupNode.id],
  };
};

export const ungroupNodeTreeState = (
  state: Pick<EditorStoreState, "focusedGroupId" | "nodes">,
  groupNodeId: string
): EditorStorePatch => {
  const groupNode = state.nodes.find((node) => node.id === groupNodeId);
  if (!isGroupNode(groupNode)) {
    return {};
  }

  const nodesById = createNodeMap(state.nodes);
  const childIdsByParent = cloneChildIdsByParent(
    getChildIdsByParent(state.nodes)
  );
  const parentId = getNodeParentId(groupNode);
  const groupChildIds = [...(childIdsByParent.get(groupNodeId) || [])];
  const siblingIds = [...(childIdsByParent.get(parentId) || [])];
  const groupIndex = siblingIds.indexOf(groupNodeId);

  if (groupIndex < 0) {
    return {};
  }

  childIdsByParent.set(
    parentId,
    siblingIds.flatMap((childId) => {
      return childId === groupNodeId ? groupChildIds : [childId];
    })
  );
  childIdsByParent.delete(groupNodeId);

  for (const childNodeId of groupChildIds) {
    const childNode = nodesById.get(childNodeId);
    if (!childNode) {
      continue;
    }

    nodesById.set(childNodeId, {
      ...childNode,
      parentId,
    });
  }

  nodesById.delete(groupNodeId);

  let focusedGroupId = state.focusedGroupId;

  if (state.focusedGroupId === groupNodeId) {
    focusedGroupId = parentId !== ROOT_PARENT_ID ? parentId : null;
  }

  return {
    focusedGroupId,
    nodes: rebuildNodesFromMaps(nodesById, childIdsByParent),
    selectedNodeIds: groupChildIds,
  };
};

export const moveNodeBlocksToBoundaryState = (
  state: Pick<EditorStoreState, "nodes">,
  nodeIds: readonly string[],
  edge: "back" | "front"
): EditorStorePatch => {
  const selectedNodeIds = getExistingNodeIds(state, nodeIds);

  if (selectedNodeIds.length === 0) {
    return {};
  }

  const nodesById = createNodeMap(state.nodes);
  const firstNode = nodesById.get(selectedNodeIds[0]);
  if (!firstNode) {
    return {};
  }

  const parentId = getNodeParentId(firstNode);
  if (
    !selectedNodeIds.every((nodeId) => {
      return getNodeParentId(nodesById.get(nodeId)) === parentId;
    })
  ) {
    return {};
  }

  const childIdsByParent = cloneChildIdsByParent(
    getChildIdsByParent(state.nodes)
  );
  const siblingIds = [...(childIdsByParent.get(parentId) || [])];
  const selectedNodeIdSet = new Set(selectedNodeIds);
  const selectedSiblings = siblingIds.filter((childId) =>
    selectedNodeIdSet.has(childId)
  );
  const unselectedSiblings = siblingIds.filter(
    (childId) => !selectedNodeIdSet.has(childId)
  );

  childIdsByParent.set(
    parentId,
    edge === "back"
      ? [...selectedSiblings, ...unselectedSiblings]
      : [...unselectedSiblings, ...selectedSiblings]
  );

  return {
    nodes: rebuildNodesFromMaps(nodesById, childIdsByParent),
  };
};

export const moveNodeBlocksState = (
  state: Pick<EditorStoreState, "focusedGroupId" | "nodes" | "selectedNodeIds">,
  nodeIds: readonly string[],
  targetParentId = ROOT_PARENT_ID,
  beforeNodeId: string | null = null
): EditorStorePatch => {
  const movedNodeIds = getExistingNodeIds(state, nodeIds);

  if (movedNodeIds.length === 0) {
    return {};
  }

  const nodesById = createNodeMap(state.nodes);
  if (
    targetParentId !== ROOT_PARENT_ID &&
    movedNodeIds.some((nodeId) => isArtboardNode(nodesById.get(nodeId)))
  ) {
    return {};
  }

  const targetParentNode =
    targetParentId === ROOT_PARENT_ID ? null : nodesById.get(targetParentId);

  if (!(
    targetParentId === ROOT_PARENT_ID || isContainerNode(targetParentNode)
  )) {
    return {};
  }

  if (
    movedNodeIds.some((nodeId) => {
      return (
        nodeId === targetParentId ||
        (targetParentId !== ROOT_PARENT_ID &&
          hasAncestor(nodesById, targetParentId, nodeId))
      );
    })
  ) {
    return {};
  }

  const firstNode = nodesById.get(movedNodeIds[0]);

  if (!firstNode) {
    return {};
  }

  const sourceParentId = getNodeParentId(firstNode);

  if (
    !movedNodeIds.every((nodeId) => {
      return getNodeParentId(nodesById.get(nodeId)) === sourceParentId;
    })
  ) {
    return {};
  }

  const childIdsByParent = cloneChildIdsByParent(
    getChildIdsByParent(state.nodes)
  );
  const sourceSiblingIds = [...(childIdsByParent.get(sourceParentId) || [])];
  const movedNodeIdSet = new Set(movedNodeIds);
  const orderedMovedNodeIds = sourceSiblingIds.filter((siblingId) => {
    return movedNodeIdSet.has(siblingId);
  });

  if (orderedMovedNodeIds.length !== movedNodeIds.length) {
    return {};
  }

  const nextSourceSiblingIds = sourceSiblingIds.filter((siblingId) => {
    return !movedNodeIdSet.has(siblingId);
  });
  const targetSiblingIds = [
    ...((targetParentId === sourceParentId
      ? nextSourceSiblingIds
      : childIdsByParent.get(targetParentId)) || []),
  ];

  if (beforeNodeId && !targetSiblingIds.includes(beforeNodeId)) {
    return {};
  }

  const insertionIndex = beforeNodeId
    ? targetSiblingIds.indexOf(beforeNodeId)
    : targetSiblingIds.length;
  const nextTargetSiblingIds = [
    ...targetSiblingIds.slice(0, insertionIndex),
    ...orderedMovedNodeIds,
    ...targetSiblingIds.slice(insertionIndex),
  ];

  childIdsByParent.set(targetParentId, nextTargetSiblingIds);

  if (sourceParentId !== targetParentId) {
    childIdsByParent.set(sourceParentId, nextSourceSiblingIds);
  }

  for (const movedNodeId of orderedMovedNodeIds) {
    const movedNode = nodesById.get(movedNodeId);

    if (!movedNode) {
      continue;
    }

    nodesById.set(movedNodeId, {
      ...movedNode,
      parentId: targetParentId,
    });
  }

  const nextNodes = cleanupEmptyGroups(
    rebuildNodesFromMaps(nodesById, childIdsByParent)
  );
  const nextNodeIds = new Set(nextNodes.map((node) => node.id));

  return {
    focusedGroupId:
      state.focusedGroupId && nextNodeIds.has(state.focusedGroupId)
        ? state.focusedGroupId
        : null,
    nodes: nextNodes,
    selectedNodeIds: state.selectedNodeIds.filter((nodeId) =>
      nextNodeIds.has(nodeId)
    ),
  };
};

export const replaceNodeBlocksState = (
  state: Pick<EditorStoreState, "focusedGroupId" | "nodes">,
  nodeIds: readonly string[],
  insertedNodes: readonly NodeDocument[]
): EditorStorePatch => {
  const replacedNodeIds = getExistingNodeIds(state, nodeIds);

  if (!(replacedNodeIds.length > 0 && insertedNodes.length > 0)) {
    return {};
  }

  const nodesById = createNodeMap(state.nodes);
  const firstNode = nodesById.get(replacedNodeIds[0]);

  if (!firstNode) {
    return {};
  }

  const parentId = getNodeParentId(firstNode);

  if (
    !replacedNodeIds.every((nodeId) => {
      return getNodeParentId(nodesById.get(nodeId)) === parentId;
    })
  ) {
    return {};
  }

  const siblingIds = getChildIdsByParent(state.nodes).get(parentId) || [];
  const replacedNodeIdSet = new Set(replacedNodeIds);
  const orderedReplacedNodeIds = siblingIds.filter((childId) => {
    return replacedNodeIdSet.has(childId);
  });

  if (orderedReplacedNodeIds.length !== replacedNodeIds.length) {
    return {};
  }

  const beforeNodeId =
    siblingIds
      .slice(siblingIds.indexOf(orderedReplacedNodeIds.at(-1) || "") + 1)
      .find((childId) => !replacedNodeIdSet.has(childId)) || null;
  const nextNodes = removeNodeSubtreesWithoutCleanup(
    state.nodes,
    orderedReplacedNodeIds
  );
  const nextNodesById = createNodeMap(nextNodes);
  const childIdsByParent = cloneChildIdsByParent(
    getChildIdsByParent(nextNodes)
  );
  const insertedRootNodeIds = getInsertedRootNodeIds(insertedNodes);

  for (const insertedNode of insertedNodes) {
    nextNodesById.set(insertedNode.id, insertedNode);
  }

  for (const [childParentId, childIds] of getChildIdsByParent(insertedNodes)) {
    if (childParentId === parentId) {
      continue;
    }

    childIdsByParent.set(childParentId, childIds);
  }

  const remainingSiblingIds = [...(childIdsByParent.get(parentId) || [])];
  const insertionIndex = beforeNodeId
    ? remainingSiblingIds.indexOf(beforeNodeId)
    : remainingSiblingIds.length;
  const nextSiblingIds = [
    ...remainingSiblingIds.slice(0, insertionIndex),
    ...insertedRootNodeIds,
    ...remainingSiblingIds.slice(insertionIndex),
  ];

  childIdsByParent.set(parentId, nextSiblingIds);

  const rebuiltNodes = cleanupEmptyGroups(
    rebuildNodesFromMaps(nextNodesById, childIdsByParent)
  );
  const nextNodeIds = new Set(rebuiltNodes.map((node) => node.id));

  return {
    focusedGroupId:
      state.focusedGroupId && nextNodeIds.has(state.focusedGroupId)
        ? state.focusedGroupId
        : null,
    nodes: rebuiltNodes,
    selectedNodeIds: insertedRootNodeIds,
  };
};

export const setChildNodeOrderState = (
  state: Pick<EditorStoreState, "nodes">,
  parentId: string,
  orderedChildIds: readonly string[]
): EditorStorePatch => {
  const childIdsByParent = cloneChildIdsByParent(
    getChildIdsByParent(state.nodes)
  );
  const siblingIds = childIdsByParent.get(parentId) || [];

  if (orderedChildIds.length !== siblingIds.length) {
    return {};
  }

  if (
    orderedChildIds.some((childId) => !siblingIds.includes(childId)) ||
    siblingIds.some((childId) => !orderedChildIds.includes(childId))
  ) {
    return {};
  }

  childIdsByParent.set(parentId, [...orderedChildIds]);

  return {
    nodes: rebuildNodesFromMaps(createNodeMap(state.nodes), childIdsByParent),
  };
};

export const setRootNodeOrderState = (
  state: Pick<EditorStoreState, "nodes">,
  orderedRootIds: readonly string[]
): EditorStorePatch => {
  return setChildNodeOrderState(state, ROOT_PARENT_ID, orderedRootIds);
};

export const toggleNodeVisibilityTreeState = (
  state: Pick<EditorStoreState, "nodes">,
  nodeId: string
): EditorStorePatch => {
  const node = state.nodes.find((currentNode) => currentNode.id === nodeId);
  if (!node) {
    return {};
  }

  return {
    nodes: state.nodes.map((currentNode) => {
      if (currentNode.id !== nodeId) {
        return currentNode;
      }

      return {
        ...currentNode,
        visible: currentNode.visible === false,
      };
    }),
  };
};
