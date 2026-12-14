import type { Editor } from "@punchpress/engine";
import type { Glyph } from "@/components/icons/icon";
import {
  EditPathIcon,
  ExcludeIcon,
  IntersectIcon,
  SubtractIcon,
  UniteIcon,
} from "@/components/icons/paths";
import { getPathEditingToolbarActions } from "./path-editing-actions";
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
        if (editor.tools.pathEditing.start(selectedNode.id)) {
          editor.tools.setActive("node");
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
      onSelect: () => editor.document.paths.unite(state.visibleSelectedNodeIds),
      title: "Unite selection",
    },
    {
      icon: SubtractIcon,
      id: "subtract-selection",
      isVisible: state.selectionBooleanOperations.subtract,
      onSelect: () =>
        editor.document.paths.subtract(state.visibleSelectedNodeIds),
      title: "Subtract selection",
    },
    {
      icon: IntersectIcon,
      id: "intersect-selection",
      isVisible: state.selectionBooleanOperations.intersect,
      onSelect: () =>
        editor.document.paths.intersect(state.visibleSelectedNodeIds),
      title: "Intersect selection",
    },
    {
      icon: ExcludeIcon,
      id: "exclude-selection",
      isVisible: state.selectionBooleanOperations.exclude,
      onSelect: () =>
        editor.document.paths.exclude(state.visibleSelectedNodeIds),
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
