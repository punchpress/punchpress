import type { EditorStoreState } from "./editor-store-types";
import { moveNodeBlocksToBoundaryState } from "./node-tree-state";

export const getSelectedNodeIds = (
  state: Pick<EditorStoreState, "nodes" | "selectedNodeIds">,
  nodeIds: readonly string[] = state.selectedNodeIds
) => {
  if (!(Array.isArray(nodeIds) && nodeIds.length > 0)) {
    return [];
  }

  const nodes = new Map(state.nodes.map((node) => [node.id, node]));
  const selectable = (id: string) => {
    let node = nodes.get(id);
    if (!node) return false;
    while (node) {
      if (node.locked) return false;
      node = nodes.get(node.parentId);
    }
    return true;
  };
  const selectedNodeIds = new Set<string>();

  for (const nodeId of nodeIds) {
    if (nodeId && selectable(nodeId)) {
      selectedNodeIds.add(nodeId);
    }
  }

  return [...selectedNodeIds];
};

export const moveNodesToBoundaryState = (
  state: Pick<EditorStoreState, "nodes" | "selectedNodeIds">,
  nodeIds: readonly string[],
  edge: "back" | "front"
) => {
  const selectedNodeIds = getSelectedNodeIds(state, nodeIds);

  if (selectedNodeIds.length === 0) {
    return {};
  }

  return moveNodeBlocksToBoundaryState(state, selectedNodeIds, edge);
};
