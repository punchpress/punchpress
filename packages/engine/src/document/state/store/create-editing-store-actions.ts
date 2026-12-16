import type { NodeDocument } from "@punchpress/punch-schema";
import { remapCharacterStyles } from "../../../nodes";
import { measurePerf } from "../../../perf-hooks";
import { PERF_SPANS } from "../../../perf-labels";
import { commitEditingState, finalizeEditingState } from "./editing-state";
import type { EditorStoreSet, EditorStoreState } from "./editor-store-types";
import {
  enterTextEditingInteractionState,
  exitPathEditingInteractionState,
  resetTransientCanvasInteractionState,
} from "./interaction-state";
import { mapNodeById, withDocumentMutation } from "./node-mutations";
import { getSelectedNodeIds } from "./selection-state";

const shouldPreservePathEditingSelection = (
  state: EditorStoreState,
  nextSelectedNodeIds: readonly string[]
) => {
  if (!(state.pathEditingNodeId && nextSelectedNodeIds.length === 1)) {
    return false;
  }

  return nextSelectedNodeIds[0] === state.pathEditingNodeId;
};

export const createEditingStoreActions = (set: EditorStoreSet) => {
  return {
    cancelEditing: () => {
      set((state) => {
        if (!state.editingNodeId) {
          return {};
        }

        return withDocumentMutation(state, {
          editingNodeId: null,
          editingOriginalText: "",
          editingText: state.editingOriginalText,
          ...resetTransientCanvasInteractionState(),
          nodes: mapNodeById(state.nodes, state.editingNodeId, (node) => ({
            ...node,
            characterStyles: remapCharacterStyles(
              node.type === "text" ? node.characterStyles : undefined,
              state.editingText,
              state.editingOriginalText
            ),
            text: state.editingOriginalText,
          })),
        });
      });
    },

    clearSelection: () => {
      measurePerf(PERF_SPANS.storeSelectionClearSet, () => {
        set((state) => {
          return measurePerf(PERF_SPANS.storeSelectionClearReduce, () => {
            if (state.editingNodeId) {
              return withDocumentMutation(state, commitEditingState(state, []));
            }

            return {
              ...exitPathEditingInteractionState(),
              selectedNodeIds: [],
            };
          });
        });
      });
    },

    commitEditing: () => {
      set((state) => {
        return withDocumentMutation(state, commitEditingState(state));
      });
    },

    setEditingText: (value: string) => {
      set((state) => {
        if (!state.editingNodeId) {
          return {
            editingText: value,
          };
        }

        return withDocumentMutation(state, {
          editingText: value,
          nodes: mapNodeById(state.nodes, state.editingNodeId, (node) => ({
            ...node,
            characterStyles: remapCharacterStyles(
              node.type === "text" ? node.characterStyles : undefined,
              state.editingText,
              value
            ),
            text: value.length > 0 ? value : " ",
          })),
        });
      });
    },

    startEditing: (node: NodeDocument | null | undefined) => {
      set((state) => {
        if (!(node && node.type === "text")) {
          return {};
        }

        const baseState =
          state.editingNodeId && state.editingNodeId !== node.id
            ? commitEditingState(state, [node.id])
            : {};

        return withDocumentMutation(state, {
          ...baseState,
          activeLayerId: node.id,
          activeTool: "pointer",
          editingNodeId: node.id,
          editingOriginalText: node.text,
          editingSelection: {
            end: [...node.text].length,
            start: [...node.text].length,
          },
          editingText: node.text,
          ...enterTextEditingInteractionState(),
          selectedNodeIds: [node.id],
        });
      });
    },

    selectNode: (nodeId: string) => {
      set((state) => {
        const nextSelectedNodeIds = getSelectedNodeIds(state, [nodeId]);
        const preservesPathEditing = shouldPreservePathEditingSelection(
          state,
          nextSelectedNodeIds
        );

        if (state.editingNodeId && state.editingNodeId !== nodeId) {
          return withDocumentMutation(
            state,
            commitEditingState(state, nextSelectedNodeIds)
          );
        }

        return {
          activeLayerId: state.nodes.some((node) => node.id === nodeId)
            ? nodeId
            : state.activeLayerId,
          ...(preservesPathEditing ? {} : exitPathEditingInteractionState()),
          pathEditingNodeId: preservesPathEditing
            ? state.pathEditingNodeId
            : null,
          pathEditingPoint: preservesPathEditing
            ? state.pathEditingPoint
            : null,
          pathEditingPoints: preservesPathEditing
            ? state.pathEditingPoints
            : [],
          selectedNodeIds: nextSelectedNodeIds,
        };
      });
    },

    selectNodes: (nodeIds: readonly string[]) => {
      measurePerf(PERF_SPANS.storeSelectionSelectSet, () => {
        set((state) => {
          return measurePerf(PERF_SPANS.storeSelectionSelectReduce, () => {
            const nextSelectedNodeIds = measurePerf(
              PERF_SPANS.storeSelectionSelectResolveTargets,
              () => getSelectedNodeIds(state, nodeIds)
            );
            const preservesPathEditing = shouldPreservePathEditingSelection(
              state,
              nextSelectedNodeIds
            );

            if (
              state.editingNodeId &&
              (nextSelectedNodeIds.length !== 1 ||
                nextSelectedNodeIds[0] !== state.editingNodeId)
            ) {
              return withDocumentMutation(
                state,
                finalizeEditingState(state, nextSelectedNodeIds)
              );
            }

            return {
              activeLayerId: nextSelectedNodeIds.at(-1) || state.activeLayerId,
              ...(preservesPathEditing
                ? {}
                : exitPathEditingInteractionState()),
              pathEditingNodeId: preservesPathEditing
                ? state.pathEditingNodeId
                : null,
              pathEditingPoint: preservesPathEditing
                ? state.pathEditingPoint
                : null,
              pathEditingPoints: preservesPathEditing
                ? state.pathEditingPoints
                : [],
              selectedNodeIds: nextSelectedNodeIds,
            };
          });
        });
      });
    },

    toggleNodeSelection: (nodeId: string) => {
      set((state) => {
        const nextSelectedNodeIds = state.selectedNodeIds.includes(nodeId)
          ? state.selectedNodeIds.filter(
              (selectedNodeId) => selectedNodeId !== nodeId
            )
          : getSelectedNodeIds(state, [...state.selectedNodeIds, nodeId]);
        const preservesPathEditing = shouldPreservePathEditingSelection(
          state,
          nextSelectedNodeIds
        );

        if (
          state.editingNodeId &&
          (nextSelectedNodeIds.length !== 1 ||
            nextSelectedNodeIds[0] !== state.editingNodeId)
        ) {
          return withDocumentMutation(
            state,
            finalizeEditingState(state, nextSelectedNodeIds)
          );
        }

        const removesSelectedNode = state.selectedNodeIds.includes(nodeId);

        return {
          activeLayerId:
            (removesSelectedNode ? nextSelectedNodeIds.at(-1) : nodeId) ||
            state.activeLayerId,
          ...(preservesPathEditing ? {} : exitPathEditingInteractionState()),
          pathEditingNodeId: preservesPathEditing
            ? state.pathEditingNodeId
            : null,
          pathEditingPoint: preservesPathEditing
            ? state.pathEditingPoint
            : null,
          pathEditingPoints: preservesPathEditing
            ? state.pathEditingPoints
            : [],
          selectedNodeIds: nextSelectedNodeIds,
        };
      });
    },
  };
};
