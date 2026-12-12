import type { NodeDocument } from "@punchpress/punch-schema";
import type { EditorStorePatch, EditorStoreState } from "./editor-store-types";
import { exitPathEditingInteractionState } from "./interaction-state";

export const reconcileReceivedNodesState = (
  state: EditorStoreState,
  nodes: NodeDocument[]
): EditorStorePatch | EditorStoreState => {
  if (nodes === state.nodes) {
    return state;
  }

  const ids = new Set(nodes.map((node) => node.id));
  const keep = (id: string | null) => (id && ids.has(id) ? id : null);
  const selectedNodeIds = state.selectedNodeIds.filter((id) => ids.has(id));
  const isEditingGone = state.editingNodeId && !ids.has(state.editingNodeId);
  const isPathEditingGone =
    state.pathEditingNodeId && !ids.has(state.pathEditingNodeId);

  return {
    focusedGroupId: keep(state.focusedGroupId),
    hoveredNodeId: keep(state.hoveredNodeId),
    nodes,
    selectedNodeIds:
      selectedNodeIds.length === state.selectedNodeIds.length
        ? state.selectedNodeIds
        : selectedNodeIds,
    ...(isEditingGone
      ? {
          activeTool: "pointer",
          editingNodeId: null,
          editingOriginalText: "",
          editingText: "",
        }
      : {}),
    ...(isPathEditingGone
      ? {
          ...exitPathEditingInteractionState(),
          pathEditingNodeId: null,
          pathEditingPoint: null,
          pathEditingPoints: [],
        }
      : {}),
  };
};
