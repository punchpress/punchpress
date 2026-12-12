import type { ShapeKindDocument } from "@punchpress/punch-schema";
import type { PathEditingPointRef } from "../../../nodes/node-capabilities-types";
import type {
  EditorStorePatch,
  EditorStoreSet,
  EditorViewport,
} from "./editor-store-types";
import { exitPathEditingInteractionState } from "./interaction-state";
import { normalizePathPointSelection } from "./path/path-point-selection";

export const createSelectionStoreActions = (set: EditorStoreSet) => {
  return {
    applyInteractionState: (patch: EditorStorePatch) => {
      set(() => ({
        ...patch,
      }));
    },

    setActiveTool: (activeTool: string) => {
      const keepsPathEditing =
        activeTool === "pointer" ||
        activeTool === "pen" ||
        activeTool === "node";

      set((state) => ({
        activeTool,
        ...(keepsPathEditing ? {} : exitPathEditingInteractionState()),
        pathEditingNodeId: keepsPathEditing ? state.pathEditingNodeId : null,
      }));
    },

    setHoveredNodeId: (nodeId: string | null) => {
      set((state) => {
        const hoveredNodeId =
          state.isHoveringSuppressed ||
          !state.nodes.some((node) => node.id === nodeId)
            ? null
            : nodeId;

        if (hoveredNodeId === state.hoveredNodeId) {
          return state;
        }

        return { hoveredNodeId };
      });
    },

    setFocusedGroupId: (focusedGroupId: string | null) => {
      set((state) => ({
        focusedGroupId:
          focusedGroupId &&
          state.nodes.some((node) => node.id === focusedGroupId)
            ? focusedGroupId
            : null,
      }));
    },

    setNextShapeKind: (nextShapeKind: ShapeKindDocument) => {
      set(() => ({
        nextShapeKind,
      }));
    },

    setPathEditingNodeId: (nodeId: string | null) => {
      set(() => ({
        pathEditingNodeId: nodeId || null,
        pathEditingPoint: null,
        pathEditingPoints: [],
      }));
    },

    setPathEditingPoint: (point: PathEditingPointRef | null) => {
      const nextSelection = normalizePathPointSelection(point ? [point] : []);

      set(() => ({
        ...nextSelection,
      }));
    },

    setPathEditingPoints: (
      points: readonly PathEditingPointRef[],
      primaryPoint: PathEditingPointRef | null = null
    ) => {
      set(() => ({
        ...normalizePathPointSelection(points, primaryPoint),
      }));
    },

    setPenDirectSelectionModifierPressed: (
      penDirectSelectionModifierPressed: boolean
    ) => {
      set(() => ({
        penDirectSelectionModifierPressed,
      }));
    },

    setPenPointTypeToggleModifierPressed: (
      penPointTypeToggleModifierPressed: boolean
    ) => {
      set(() => ({
        penPointTypeToggleModifierPressed,
      }));
    },

    setHoveringSuppressed: (isHoveringSuppressed: boolean) => {
      set((state) => ({
        hoveredNodeId: isHoveringSuppressed ? null : state.hoveredNodeId,
        isHoveringSuppressed,
      }));
    },

    setSelectionDragging: (isSelectionDragging: boolean) => {
      set(() => ({
        isSelectionDragging,
      }));
    },

    setSelectionRotating: (isSelectionRotating: boolean) => {
      set(() => ({
        isSelectionRotating,
      }));
    },

    setTextPathPositioning: (isTextPathPositioning: boolean) => {
      set(() => ({
        isTextPathPositioning,
      }));
    },

    setFocused: (isFocused: boolean) => {
      set(() => ({
        isFocused,
      }));
    },

    setSpacePressed: (spacePressed: boolean) => {
      set(() => ({
        spacePressed,
      }));
    },

    setViewportZoom: (zoom: number) => {
      set((state) => ({
        viewport: {
          ...state.viewport,
          zoom,
        },
      }));
    },

    setViewport: (viewport: Partial<EditorViewport>) => {
      set((state) => ({
        viewport: {
          x: viewport.x ?? state.viewport.x,
          y: viewport.y ?? state.viewport.y,
          zoom: viewport.zoom ?? state.viewport.zoom,
        },
      }));
    },
  };
};
