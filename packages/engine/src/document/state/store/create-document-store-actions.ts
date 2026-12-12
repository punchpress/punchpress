import type {
  LocalFontDescriptor,
  NodeDocument,
} from "@punchpress/punch-schema";
import { INITIAL_COMMENT_UI } from "../../../collaboration/comments/comment-ui-state";
import type { Point } from "../../../nodes/primitives/geometry-types";
import { toInternalEditorNodes } from "../../../nodes/vector/vector-document-conversion";
import type { ContourOwnedVectorNode } from "../../../nodes/vector/vector-types";
import {
  type InsertClipboardContentOptions,
  insertClipboardContentState,
  pasteClipboardContentState,
  pasteTextState,
} from "./clipboard-state";
import { createNodeAddActions } from "./create-node-add-actions";
import {
  deleteNodeState,
  deleteNodesState,
  reconcilePathEditingState,
  toggleNodeVisibilityState,
} from "./document-state";
import type {
  ClipboardContentInput,
  EditorStoreSet,
  FontDescriptorInput,
  NodeUpdater,
} from "./editor-store-types";
import { exitPathEditingInteractionState } from "./interaction-state";
import {
  mapNodeById,
  mapNodesByIds,
  withDocumentMutation,
} from "./node-mutations";
import {
  groupNodeTreeState,
  moveNodeBlocksState,
  replaceNodeBlocksState,
  setChildNodeOrderState,
  setRootNodeOrderState,
  ungroupNodeTreeState,
} from "./node-tree-state";
import { reconcileReceivedNodesState } from "./received-nodes-state";
import {
  getSelectedNodeIds,
  moveNodesToBoundaryState,
} from "./selection-state";

export const createDocumentStoreActions = (
  set: EditorStoreSet,
  resolveDefaultFont: () => LocalFontDescriptor
) => {
  const getInsertedRootNodeIds = (nodes: readonly NodeDocument[]) => {
    const insertedNodeIds = new Set(nodes.map((node) => node.id));

    return nodes
      .filter((node) => !insertedNodeIds.has(node.parentId))
      .map((node) => node.id);
  };

  return {
    ...createNodeAddActions(set, resolveDefaultFont),

    deleteSelected: () => {
      set((state) => {
        if (state.selectedNodeIds.length === 0) {
          return {};
        }

        return withDocumentMutation(
          state,
          deleteNodesState(state, state.selectedNodeIds)
        );
      });
    },

    deleteNodeById: (nodeId: string) => {
      set((state) => {
        return withDocumentMutation(state, deleteNodeState(state, nodeId));
      });
    },

    insertClipboardContent: (
      content: ClipboardContentInput,
      options?: InsertClipboardContentOptions
    ) => {
      set((state) => {
        return withDocumentMutation(
          state,
          insertClipboardContentState(state, content, options)
        );
      });
    },

    pasteClipboardContent: (content: ClipboardContentInput, offset?: Point) => {
      set((state) => {
        return withDocumentMutation(
          state,
          pasteClipboardContentState(state, content, { offset })
        );
      });
    },

    pasteText: (
      text: string,
      font: FontDescriptorInput,
      point?: Point | null
    ) => {
      set((state) => {
        return withDocumentMutation(
          state,
          pasteTextState(state, text, font, point)
        );
      });
    },

    insertNodes: (
      nodes: readonly (NodeDocument | ContourOwnedVectorNode)[]
    ) => {
      if (!Array.isArray(nodes) || nodes.length === 0) {
        return;
      }

      const normalizedNodes = toInternalEditorNodes(nodes);

      set((state) =>
        withDocumentMutation(state, {
          activeTool: "pointer",
          editingNodeId: null,
          editingOriginalText: "",
          editingText: "",
          focusedGroupId: null,
          nodes: [...state.nodes, ...normalizedNodes],
          pathEditingNodeId: null,
          pathEditingPoint: null,
          pathEditingPoints: [],
          selectedNodeIds: getInsertedRootNodeIds(normalizedNodes),
        })
      );
    },

    // Store changes made outside the session (undo, remote merges, direct
    // record writes) drop session references to nodes that no longer exist.
    receiveNodes: (nodes: NodeDocument[]) => {
      set((state) => reconcileReceivedNodesState(state, nodes));
    },

    loadNodes: (nodes: readonly (NodeDocument | ContourOwnedVectorNode)[]) => {
      const normalizedNodes = toInternalEditorNodes(nodes);

      set((state) => ({
        activeTool: "pointer",
        comments: {
          ...INITIAL_COMMENT_UI,
          revision: state.comments.revision,
          showResolved: state.comments.showResolved,
        },
        editingNodeId: null,
        editingOriginalText: "",
        editingText: "",
        focusedGroupId: null,
        ...exitPathEditingInteractionState(),
        nodes: [...normalizedNodes],
        pathEditingNodeId: null,
        pathEditingPoint: null,
        pathEditingPoints: [],
        rasterCropSession: null,
        selectedNodeIds: [],
        viewport: state.viewport,
      }));
    },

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

    toggleNodeVisibilityById: (nodeId: string) => {
      set((state) => {
        return withDocumentMutation(
          state,
          toggleNodeVisibilityState(state, nodeId)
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

    updateNodeById: (nodeId: string, updater: NodeUpdater) => {
      set((state) => {
        const nodes = mapNodeById(state.nodes, nodeId, updater);

        return withDocumentMutation(
          state,
          reconcilePathEditingState(state, nodes)
        );
      });
    },

    updateNodesById: (nodeIds: readonly string[], updater: NodeUpdater) => {
      set((state) => {
        const nodes = mapNodesByIds(
          state.nodes,
          getSelectedNodeIds(state, nodeIds),
          updater
        );

        return withDocumentMutation(
          state,
          reconcilePathEditingState(state, nodes)
        );
      });
    },

    updateSelectedNode: (updater: NodeUpdater) => {
      set((state) => {
        if (state.selectedNodeIds.length === 0) {
          return {};
        }

        const nodes = mapNodesByIds(
          state.nodes,
          state.selectedNodeIds,
          updater
        );

        return withDocumentMutation(
          state,
          reconcilePathEditingState(state, nodes)
        );
      });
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
