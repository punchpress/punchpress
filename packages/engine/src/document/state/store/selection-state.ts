import type { EditorStoreState } from "./editor-store-types";
import { moveNodeBlocksToBoundaryState } from "./node-tree-state";

export const getSelectedNodeIds = (
  state: Pick<EditorStoreState, "nodes" | "selectedNodeIds">,
  nodeIds: readonly string[] = state.selectedNodeIds
) => {
  if (!(Array.isArray(nodeIds) && nodeIds.length > 0)) {
    return [];
  }

  const availableNodeIds = new Set(state.nodes.map((node) => node.id));
  // Insertion-ordered: keeps the first occurrence of each available id.
  const selectedNodeIds = new Set<string>();

  for (const nodeId of nodeIds) {
    if (nodeId && availableNodeIds.has(nodeId)) {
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
