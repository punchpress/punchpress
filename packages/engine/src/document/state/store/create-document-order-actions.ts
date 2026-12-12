import type { NodeDocument } from "@punchpress/punch-schema";
import type { EditorStoreSet } from "./editor-store-types";
import { withDocumentMutation } from "./node-mutations";
import {
  groupNodeTreeState,
  moveNodeBlocksState,
  replaceNodeBlocksState,
  setChildNodeOrderState,
  setRootNodeOrderState,
  ungroupNodeTreeState,
} from "./node-tree-state";
import { moveNodesToBoundaryState } from "./selection-state";

export const createDocumentOrderActions = (set: EditorStoreSet) => {
  return {
    sendNodeToBack: (nodeId: string) => {
      set((state) => {
        return withDocumentMutation(
          state,
          moveNodesToBoundaryState(state, [nodeId], "back")
        );
      });
    },

    sendSelectedNodesToBack: () => {
      set((state) => {
        return withDocumentMutation(
          state,
          moveNodesToBoundaryState(state, state.selectedNodeIds, "back")
        );
      });
    },

    setNodeOrder: (orderedIds: readonly string[], parentId?: string) => {
      set((state) =>
        withDocumentMutation(state, {
          ...(parentId
            ? setChildNodeOrderState(state, parentId, orderedIds)
            : setRootNodeOrderState(state, orderedIds)),
        })
      );
    },

    moveNodeToParent: (
      nodeId: string,
      parentId?: string,
      beforeNodeId: string | null = null
    ) => {
      set((state) =>
        withDocumentMutation(
          state,
          moveNodeBlocksState(state, [nodeId], parentId, beforeNodeId)
        )
      );
    },

    replaceNodeBlocks: (
      nodeIds: readonly string[],
      insertedNodes: readonly NodeDocument[]
    ) => {
      if (!(Array.isArray(insertedNodes) && insertedNodes.length > 0)) {
        return;
      }

      set((state) =>
        withDocumentMutation(
          state,
          replaceNodeBlocksState(state, nodeIds, insertedNodes)
        )
      );
    },

    bringNodeToFront: (nodeId: string) => {
      set((state) => {
        return withDocumentMutation(
          state,
          moveNodesToBoundaryState(state, [nodeId], "front")
        );
      });
    },

    bringSelectedNodesToFront: () => {
      set((state) => {
        return withDocumentMutation(
          state,
          moveNodesToBoundaryState(state, state.selectedNodeIds, "front")
        );
      });
    },

    groupSelectedNodes: () => {
      set((state) => {
        return withDocumentMutation(
          state,
          groupNodeTreeState(state, state.selectedNodeIds)
        );
      });
    },

    ungroupNodeById: (nodeId: string) => {
      set((state) => {
        return withDocumentMutation(state, ungroupNodeTreeState(state, nodeId));
      });
    },
  };
};
