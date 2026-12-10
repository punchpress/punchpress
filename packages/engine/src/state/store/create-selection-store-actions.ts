import { exitPathEditingInteractionState } from "./interaction-state";
import { normalizePathPointSelection } from "./path/path-point-selection";

export const createSelectionStoreActions = (set) => {
  return {
    applyInteractionState: (patch) => {
      set(() => ({
        ...patch,
      }));
    },

    setActiveTool: (activeTool) => {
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

    setHoveredNodeId: (nodeId) => {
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

    setFocusedGroupId: (focusedGroupId) => {
      set((state) => ({
        focusedGroupId:
          focusedGroupId &&
          state.nodes.some((node) => node.id === focusedGroupId)
            ? focusedGroupId
            : null,
      }));
    },

    setNextShapeKind: (nextShapeKind) => {
      set(() => ({
        nextShapeKind,
      }));
    },

    setPathEditingNodeId: (nodeId) => {
      set(() => ({
        pathEditingNodeId: nodeId || null,
        pathEditingPoint: null,
        pathEditingPoints: [],
      }));
    },

    setPathEditingPoint: (point) => {
      const nextSelection = normalizePathPointSelection(point ? [point] : []);

      set(() => ({
        ...nextSelection,
      }));
    },

    setPathEditingPoints: (points, primaryPoint = null) => {
      set(() => ({
        ...normalizePathPointSelection(points, primaryPoint),
      }));
    },

    setPenDirectSelectionModifierPressed: (
      penDirectSelectionModifierPressed
    ) => {
      set(() => ({
        penDirectSelectionModifierPressed,
      }));
    },

    setPenPointTypeToggleModifierPressed: (
      penPointTypeToggleModifierPressed
    ) => {
      set(() => ({
        penPointTypeToggleModifierPressed,
      }));
    },

    setHoveringSuppressed: (isHoveringSuppressed) => {
      set((state) => ({
        hoveredNodeId: isHoveringSuppressed ? null : state.hoveredNodeId,
        isHoveringSuppressed,
      }));
    },

    setSelectionDragging: (isSelectionDragging) => {
      set(() => ({
        isSelectionDragging,
      }));
    },

    setSelectionRotating: (isSelectionRotating) => {
      set(() => ({
        isSelectionRotating,
      }));
    },

    setTextPathPositioning: (isTextPathPositioning) => {
      set(() => ({
        isTextPathPositioning,
      }));
    },

    setFocused: (isFocused) => {
      set(() => ({
        isFocused,
      }));
    },

    setSpacePressed: (spacePressed) => {
      set(() => ({
        spacePressed,
      }));
    },

    setViewportZoom: (zoom) => {
      set((state) => ({
        viewport: {
          ...state.viewport,
          zoom,
        },
      }));
    },

    setViewport: (viewport) => {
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
