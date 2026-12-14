import type { Editor } from "@punchpress/engine";
import type { Glyph } from "@/components/icons/icon";
import {
  EditPathIcon,
  ExcludeIcon,
  IntersectIcon,
  SubtractIcon,
  UniteIcon,
} from "@/components/icons/paths";
import type { SelectionToolbarState } from "./use-toolbar-state";

export interface SelectionToolbarAction {
  icon?: Glyph;
  id: string;
  isActive: boolean;
  isIconOnly?: boolean;
  label: string;
  onSelect: () => void;
  shortcutLabel?: string;
  title: string;
  variant: "ghost";
}

const getPathEditingToolbarActions = (
  editor: Editor,
  state: SelectionToolbarState
): SelectionToolbarAction[] => {
  const selectedNode = state.selectedNode;
  if (!(
    selectedNode &&
    state.canEditPath &&
    state.hasPathEditingMode &&
    state.isPathEditing
  )) {
    return [];
  }

  const selectedPathPoints =
    state.selectedPathPoints || editor.pathEditingPoints;
  const hasSelectedPathPoints = selectedPathPoints.length > 0;
  const suppressAnchorPointActions = Boolean(
    hasSelectedPathPoints &&
    selectedPathPoints.length === 1 &&
    state.selectedPathPointCornerControlKind === "detected"
  );
  const actions: SelectionToolbarAction[] = [
    {
      icon: EditPathIcon,
      id: "stop-path-editing",
      isActive: true,
      isIconOnly: true,
      label: "Done editing path",
      onSelect: () => {
        editor.setActiveTool("pointer");
      },
      title: "Done editing path",
      variant: "ghost",
    },
  ];

  if (hasSelectedPathPoints) {
    actions.unshift({
      id: "clear-path-selection",
      isActive: false,
      label: "Deselect",
      onSelect: () => editor.clearPathEditingSelection(),
      shortcutLabel: "Esc",
      title: "Deselect (Esc)",
      variant: "ghost",
    });
  }

  if (
    selectedNode.type === "path" &&
    editor.canClosePathContour(selectedNode.id, state.selectedPathPoint)
  ) {
    actions.unshift({
      id: "close-curve",
      isActive: false,
      label: "Close curve",
      onSelect: () =>
        editor.closePathContour(selectedNode.id, state.selectedPathPoint),
      title: "Close the active curve",
      variant: "ghost",
    });
  }

  if (
    selectedNode.type === "path" &&
    selectedPathPoints.length === 2 &&
    editor.canJoinPathEndpoints(selectedNode.id, selectedPathPoints)
  ) {
    actions.unshift({
      id: "join-path-endpoints",
      isActive: false,
      label: "Join endpoints",
      onSelect: () =>
        editor.joinPathEndpoints(selectedNode.id, selectedPathPoints),
      title: "Join selected path endpoints",
      variant: "ghost",
    });
  }

  if (hasSelectedPathPoints && !suppressAnchorPointActions) {
    const pointActions: SelectionToolbarAction[] = [
      {
        id: "delete-point",
        isActive: false,
        label: "Delete point",
        onSelect: () => {
          if (selectedPathPoints.length > 1) {
            editor.deletePathPoints(selectedNode.id, selectedPathPoints);
            return;
          }
          editor.deletePathPoint(selectedNode.id, state.selectedPathPoint);
        },
        shortcutLabel: "Del",
        title: "Delete point (Delete)",
        variant: "ghost",
      },
      {
        id: "set-point-corner",
        isActive: false,
        label: "Corner",
        onSelect: () => editor.setPathPointType("corner", selectedNode.id),
        title: "Convert point to corner",
        variant: "ghost",
      },
      {
        id: "set-point-smooth",
        isActive: false,
        label: "Smooth",
        onSelect: () => editor.setPathPointType("smooth", selectedNode.id),
        title: "Convert point to smooth",
        variant: "ghost",
      },
    ];

    if (
      selectedNode.type === "path" &&
      state.selectedPathPoint &&
      editor.canSplitPath(selectedNode.id, state.selectedPathPoint)
    ) {
      pointActions.unshift({
        id: "split-path",
        isActive: false,
        label: "Split path",
        onSelect: () =>
          editor.splitPath(selectedNode.id, state.selectedPathPoint),
        title: "Split path at the selected point",
        variant: "ghost",
      });
    }

    actions.unshift(...pointActions);
  }

  return actions;
};

const getPathModeToolbarActions = (
  editor: Editor,
  state: SelectionToolbarState
): SelectionToolbarAction[] => {
  const selectedNode = state.selectedNode;
  if (!(
    selectedNode &&
    state.canEditPath &&
    state.hasPathEditingMode &&
    !state.isPathEditing
  )) {
    return [];
  }

  return [
    {
      icon: EditPathIcon,
      id: "start-path-editing",
      isActive: false,
      isIconOnly: true,
      label: "Edit path",
      onSelect: () => {
        if (editor.startPathEditing(selectedNode.id)) {
          editor.setActiveTool("node");
        }
      },
      title: "Edit path with Node",
      variant: "ghost",
    },
  ];
};

const getBooleanToolbarActions = (
  editor: Editor,
  state: SelectionToolbarState
): SelectionToolbarAction[] => {
  if (
    !state.canBoolean ||
    state.selectedPathPoint ||
    state.selectedPathPoints.length > 0
  ) {
    return [];
  }

  const booleanActions = [
    {
      icon: UniteIcon,
      id: "unite-selection",
      isVisible: state.selectionBooleanOperations.unite,
      onSelect: () => editor.uniteSelection(state.visibleSelectedNodeIds),
      title: "Unite selection",
    },
    {
      icon: SubtractIcon,
      id: "subtract-selection",
      isVisible: state.selectionBooleanOperations.subtract,
      onSelect: () => editor.subtractSelection(state.visibleSelectedNodeIds),
      title: "Subtract selection",
    },
    {
      icon: IntersectIcon,
      id: "intersect-selection",
      isVisible: state.selectionBooleanOperations.intersect,
      onSelect: () => editor.intersectSelection(state.visibleSelectedNodeIds),
      title: "Intersect selection",
    },
    {
      icon: ExcludeIcon,
      id: "exclude-selection",
      isVisible: state.selectionBooleanOperations.exclude,
      onSelect: () => editor.excludeSelection(state.visibleSelectedNodeIds),
      title: "Exclude selection",
    },
  ];

  return booleanActions
    .filter((action) => action.isVisible)
    .map(({ isVisible: _isVisible, ...action }) => ({
      ...action,
      isActive: false,
      isIconOnly: true,
      label: action.title,
      variant: "ghost" as const,
    }));
};

const getSharedToolbarActions = (
  editor: Editor,
  state: SelectionToolbarState
): SelectionToolbarAction[] => {
  if (
    state.visibleSelectedNodeIds.length === 0 ||
    state.selectedPathPoint ||
    state.selectedPathPoints.length > 0
  ) {
    return [];
  }

  const selectedNode = state.selectedNode;

  return [
    ...getPathModeToolbarActions(editor, state),
    ...getBooleanToolbarActions(editor, state),
    ...(selectedNode?.type === "image"
      ? [
          {
            id: "crop-raster",
            isActive: false,
            label: "Crop",
            onSelect: () => editor.raster.startCrop(selectedNode.id),
            title: "Crop Raster",
            variant: "ghost" as const,
          },
        ]
      : []),
    {
      id: "delete-selection",
      isActive: false,
      label: "Delete",
      onSelect: () => editor.nodes.deleteSelected(),
      shortcutLabel: "Del",
      title: "Delete (Delete)",
      variant: "ghost" as const,
    },
  ];
};

export const resolveSelectionToolbarActions = (
  editor: Editor,
  state: SelectionToolbarState | null
): SelectionToolbarAction[] => {
  if (!state) {
    return [];
  }

  return [
    ...getPathEditingToolbarActions(editor, state),
    ...getSharedToolbarActions(editor, state),
  ];
};
