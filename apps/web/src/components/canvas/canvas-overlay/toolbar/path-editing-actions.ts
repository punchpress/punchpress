import type { Editor } from "@punchpress/engine";
import { EditPathIcon } from "@/components/icons/paths";
import type { SelectionToolbarAction } from "./actions";
import type { SelectionToolbarState } from "./use-toolbar-state";

export const getPathEditingToolbarActions = (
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
    state.selectedPathPoints || editor.tools.pathEditing.points;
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
        editor.tools.setActive("pointer");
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
      onSelect: () => editor.tools.pathEditing.clearSelection(),
      shortcutLabel: "Esc",
      title: "Deselect (Esc)",
      variant: "ghost",
    });
  }

  if (
    selectedNode.type === "path" &&
    editor.document.paths.canCloseContour(
      selectedNode.id,
      state.selectedPathPoint
    )
  ) {
    actions.unshift({
      id: "close-curve",
      isActive: false,
      label: "Close curve",
      onSelect: () =>
        editor.document.paths.closeContour(
          selectedNode.id,
          state.selectedPathPoint
        ),
      title: "Close the active curve",
      variant: "ghost",
    });
  }

  if (
    selectedNode.type === "path" &&
    selectedPathPoints.length === 2 &&
    editor.document.paths.canJoinEndpoints(selectedNode.id, selectedPathPoints)
  ) {
    actions.unshift({
      id: "join-path-endpoints",
      isActive: false,
      label: "Join endpoints",
      onSelect: () =>
        editor.document.paths.joinEndpoints(
          selectedNode.id,
          selectedPathPoints
        ),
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
            editor.document.paths.points.deleteMany(
              selectedNode.id,
              selectedPathPoints
            );
            return;
          }
          editor.document.paths.points.delete(
            selectedNode.id,
            state.selectedPathPoint
          );
        },
        shortcutLabel: "Del",
        title: "Delete point (Delete)",
        variant: "ghost",
      },
      {
        id: "set-point-corner",
        isActive: false,
        label: "Corner",
        onSelect: () =>
          editor.document.paths.points.setType("corner", selectedNode.id),
        title: "Convert point to corner",
        variant: "ghost",
      },
      {
        id: "set-point-smooth",
        isActive: false,
        label: "Smooth",
        onSelect: () =>
          editor.document.paths.points.setType("smooth", selectedNode.id),
        title: "Convert point to smooth",
        variant: "ghost",
      },
    ];

    if (
      selectedNode.type === "path" &&
      state.selectedPathPoint &&
      editor.document.paths.canSplit(selectedNode.id, state.selectedPathPoint)
    ) {
      pointActions.unshift({
        id: "split-path",
        isActive: false,
        label: "Split path",
        onSelect: () =>
          editor.document.paths.split(selectedNode.id, state.selectedPathPoint),
        title: "Split path at the selected point",
        variant: "ghost",
      });
    }

    actions.unshift(...pointActions);
  }

  return actions;
};
