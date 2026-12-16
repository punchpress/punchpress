import { type NodeDocument, ROOT_PARENT_ID } from "@punchpress/punch-schema";
import {
  createNodeMap,
  getChildIdsByParent,
  getNodeParentId,
} from "../../../nodes";
import type { EditorStorePatch, EditorStoreState } from "./editor-store-types";
import {
  cloneChildIdsByParent,
  dedupeIds,
  getExistingNodeIds,
  rebuildNodesFromMaps,
  removeNodeSubtrees,
} from "./node-tree-state-helpers";

export {
  moveNodeBlocksState,
  replaceNodeBlocksState,
} from "./node-tree-block-state";
export {
  groupNodeTreeState,
  ungroupNodeTreeState,
} from "./node-tree-group-state";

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
    let nearestSiblingId: string | undefined;

    if (deletedIndex >= 0) {
      const maxDistance = Math.max(
        deletedIndex,
        siblingIds.length - 1 - deletedIndex
      );

      for (let distance = 1; distance <= maxDistance; distance += 1) {
        const afterId = siblingIds[deletedIndex + distance];

        if (afterId && nextNodeIds.has(afterId)) {
          nearestSiblingId = afterId;
          break;
        }

        const beforeId = siblingIds[deletedIndex - distance];

        if (beforeId && nextNodeIds.has(beforeId)) {
          nearestSiblingId = beforeId;
          break;
        }
      }
    } else {
      for (let index = siblingIds.length - 1; index >= 0; index -= 1) {
        const candidateId = siblingIds[index];

        if (nextNodeIds.has(candidateId)) {
          nearestSiblingId = candidateId;
          break;
        }
      }
    }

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

  const siblingIdSet = new Set(siblingIds);
  const seenOrderedIds = new Set<string>();

  for (const childId of orderedChildIds) {
    if (!siblingIdSet.has(childId) || seenOrderedIds.has(childId)) {
      return {};
    }

    seenOrderedIds.add(childId);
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
