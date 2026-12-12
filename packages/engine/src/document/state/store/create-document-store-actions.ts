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
import { createDocumentOrderActions } from "./create-document-order-actions";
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
import { reconcileReceivedNodesState } from "./received-nodes-state";
import { getSelectedNodeIds } from "./selection-state";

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
    ...createDocumentOrderActions(set),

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

    toggleNodeVisibilityById: (nodeId: string) => {
      set((state) => {
        return withDocumentMutation(
          state,
          toggleNodeVisibilityState(state, nodeId)
        );
      });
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
  };
};
