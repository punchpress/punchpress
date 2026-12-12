import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import {
  createDefaultGroupNode,
  getNextGroupName,
} from "../../../nodes/group/model";
import {
  createNodeMap,
  getChildIdsByParent,
  getNodeParentId,
  isGroupNode,
} from "../../../nodes/node-tree";
import type { EditorStorePatch, EditorStoreState } from "./editor-store-types";
import {
  cloneChildIdsByParent,
  getExistingNodeIds,
  rebuildNodesFromMaps,
} from "./node-tree-state-helpers";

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
