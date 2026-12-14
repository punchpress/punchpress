import type { Editor } from "../../editor";

export const handleDeleteShortcutKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  if (key !== "backspace" && key !== "delete") {
    return false;
  }

  event.preventDefault();
  const pathPointTargetNodeId =
    editor.pathEditingNodeId ||
    editor.getPathEditingEntryNodeId(editor.selection.id);

  const cornerControl =
    pathPointTargetNodeId &&
    editor.pathEditingPoints.length === 1 &&
    editor.pathEditingPoint
      ? editor.getPathPointCornerControl(
          pathPointTargetNodeId,
          editor.pathEditingPoint
        )
      : null;

  if (
    cornerControl &&
    "kind" in cornerControl &&
    cornerControl.kind === "detected"
  ) {
    return true;
  }

  if (
    !(editor.pathEditingPoints.length > 1
      ? editor.deletePathPoints()
      : editor.deletePathPoint())
  ) {
    editor.nodes.deleteSelected();
  }

  return true;
};

const getPathPointNudgeDelta = (event: KeyboardEvent) => {
  const distance = event.shiftKey ? 10 : 1;

  switch (event.code) {
    case "ArrowLeft":
      return { x: -distance, y: 0 };
    case "ArrowRight":
      return { x: distance, y: 0 };
    case "ArrowUp":
      return { x: 0, y: -distance };
    case "ArrowDown":
      return { x: 0, y: distance };
    default:
      return null;
  }
};

export const handlePathPointNudgeShortcutKeyDown = (
  editor: Editor,
  event: KeyboardEvent
) => {
  const delta = getPathPointNudgeDelta(event);

  if (!(
    editor.pathEditingNodeId &&
    editor.pathEditingPoints.length > 0 &&
    delta
  )) {
    return false;
  }

  event.preventDefault();
  return editor.moveSelectedPathPointsBy(delta);
};

export const handlePathEditingEscapeShortcutKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string,
  toolOwnsEscape: boolean
) => {
  if (key !== "escape" || toolOwnsEscape) {
    return false;
  }

  if (editor.pathEditingPoints.length > 0) {
    event.preventDefault();
    editor.clearPathEditingSelection();
    return true;
  }

  if (!editor.pathEditingNodeId) {
    return false;
  }

  event.preventDefault();
  if (editor.activeTool === "node") {
    editor.setActiveTool("pointer");
    return true;
  }

  editor.stopPathEditing();
  return true;
};
