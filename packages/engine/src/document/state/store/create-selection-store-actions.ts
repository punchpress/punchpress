import type { ShapeKindDocument } from "@punchpress/punch-schema";
import type { PathEditingPointRef } from "../../../nodes";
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
        if (state.isHoveringSuppressed || !nodeId) {
          return state.hoveredNodeId === null ? state : { hoveredNodeId: null };
        }

        if (nodeId === state.hoveredNodeId) {
          return state;
        }

        if (!state.nodes.some((node) => node.id === nodeId)) {
          return state.hoveredNodeId === null ? state : { hoveredNodeId: null };
        }

        return { hoveredNodeId: nodeId };
      });
    },

    setFocusedGroupId: (focusedGroupId: string | null) => {
      set((state) => {
        if (!focusedGroupId) {
          return state.focusedGroupId === null
            ? state
            : { focusedGroupId: null };
        }

        if (focusedGroupId === state.focusedGroupId) {
          return state;
        }

        const nextFocusedGroupId = state.nodes.some(
          (node) => node.id === focusedGroupId
        )
          ? focusedGroupId
          : null;

        if (nextFocusedGroupId === state.focusedGroupId) {
          return state;
        }

        return { focusedGroupId: nextFocusedGroupId };
      });
    },

    setNextShapeKind: (nextShapeKind: ShapeKindDocument) => {
      set((state) =>
        state.nextShapeKind === nextShapeKind ? state : { nextShapeKind }
      );
    },

    setPathEditingNodeId: (nodeId: string | null) => {
      const nextNodeId = nodeId ? nodeId : null;

      set((state) => {
        if (
          state.pathEditingNodeId === nextNodeId &&
          state.pathEditingPoint === null &&
          state.pathEditingPoints.length === 0
        ) {
          return state;
        }

        return {
          pathEditingNodeId: nextNodeId,
          pathEditingPoint: null,
          pathEditingPoints: [],
        };
      });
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
      set((state) =>
        state.penDirectSelectionModifierPressed ===
        penDirectSelectionModifierPressed
          ? state
          : { penDirectSelectionModifierPressed }
      );
    },

    setPenPointTypeToggleModifierPressed: (
      penPointTypeToggleModifierPressed: boolean
    ) => {
      set((state) =>
        state.penPointTypeToggleModifierPressed ===
        penPointTypeToggleModifierPressed
          ? state
          : { penPointTypeToggleModifierPressed }
      );
    },

    setHoveringSuppressed: (isHoveringSuppressed: boolean) => {
      set((state) => {
        const hoveredNodeId = isHoveringSuppressed ? null : state.hoveredNodeId;

        if (
          state.isHoveringSuppressed === isHoveringSuppressed &&
          state.hoveredNodeId === hoveredNodeId
        ) {
          return state;
        }

        return {
          hoveredNodeId,
          isHoveringSuppressed,
        };
      });
    },

    setSelectionDragging: (isSelectionDragging: boolean) => {
      set((state) =>
        state.isSelectionDragging === isSelectionDragging
          ? state
          : { isSelectionDragging }
      );
    },

    setSelectionRotating: (isSelectionRotating: boolean) => {
      set((state) =>
        state.isSelectionRotating === isSelectionRotating
          ? state
          : { isSelectionRotating }
      );
    },

    setTextPathPositioning: (isTextPathPositioning: boolean) => {
      set((state) =>
        state.isTextPathPositioning === isTextPathPositioning
          ? state
          : { isTextPathPositioning }
      );
    },

    setFocused: (isFocused: boolean) => {
      set((state) => (state.isFocused === isFocused ? state : { isFocused }));
    },

    setSpacePressed: (spacePressed: boolean) => {
      set((state) =>
        state.spacePressed === spacePressed ? state : { spacePressed }
      );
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
