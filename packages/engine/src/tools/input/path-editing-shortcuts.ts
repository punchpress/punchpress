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
    editor.tools.pathEditing.nodeId ||
    editor.tools.pathEditing.getEntryNodeId(editor.selection.id);

  const cornerControl =
    pathPointTargetNodeId &&
    editor.tools.pathEditing.points.length === 1 &&
    editor.tools.pathEditing.point
      ? editor.document.paths.corners.getPointControl(
          pathPointTargetNodeId,
          editor.tools.pathEditing.point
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
    !(editor.tools.pathEditing.points.length > 1
      ? editor.document.paths.points.deleteMany()
      : editor.document.paths.points.delete())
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
    editor.tools.pathEditing.nodeId &&
    editor.tools.pathEditing.points.length > 0 &&
    delta
  )) {
    return false;
  }

  event.preventDefault();
  return editor.document.paths.points.moveSelectedBy(delta);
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

  if (editor.tools.pathEditing.points.length > 0) {
    event.preventDefault();
    editor.tools.pathEditing.clearSelection();
    return true;
  }

  if (!editor.tools.pathEditing.nodeId) {
    return false;
  }

  event.preventDefault();
  if (editor.tools.active === "node") {
    editor.tools.setActive("pointer");
    return true;
  }

  editor.tools.pathEditing.stop();
  return true;
};
