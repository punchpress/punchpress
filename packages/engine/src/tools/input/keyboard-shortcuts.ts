import type { Editor } from "../../editor";
import { shouldIgnoreGlobalShortcutTarget } from "../../nodes";
import { resolvePixelTarget } from "../../raster";
import type { FlipAxis } from "../../selection";
import { layerShortcut } from "./layer-shortcuts";
import { navigationShortcut } from "./navigation-shortcuts";
import {
  handleDeleteShortcutKeyDown,
  handlePathEditingEscapeShortcutKeyDown,
  handlePathPointNudgeShortcutKeyDown,
} from "./path-editing-shortcuts";
import { pixelEditShortcut } from "./pixel-edit-shortcuts";
import { handlePixelOperationShortcutKeyDown } from "./pixel-operation-shortcuts";
import {
  handlePixelSelectionModalKeyDown,
  handlePixelSelectionShortcutKeyDown,
  handleQuickMaskKeyDown,
} from "./pixel-selection-shortcuts";

export {
  handleBlur,
  handlePenDirectSelectionModifierDown,
  handlePenDirectSelectionModifierUp,
  handlePenPointTypeToggleModifierDown,
  handlePenPointTypeToggleModifierUp,
  handleSpaceDown,
  handleSpaceUp,
} from "./keyboard-modifier-shortcuts";

export const handleEditingShortcutKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  if (handlePixelSelectionModalKeyDown(editor, event, key)) {
    return true;
  }

  if (pixelEditShortcut(editor, event, key)) return true;
  if (layerShortcut(editor, event)) return true;
  if (navigationShortcut(editor, event)) return true;
  if (isHistoryShortcut(event, key)) {
    event.preventDefault();
    if (event.shiftKey || key === "y") {
      editor.history.redo();
    } else {
      editor.history.undo();
    }
    return true;
  }

  if ((event.metaKey || event.ctrlKey) && !event.altKey && key === "j") {
    if (resolvePixelTarget(editor)) {
      event.preventDefault();
      if (event.shiftKey) {
        void editor.pixelSelection.layerViaCut();
      } else {
        void editor.pixelSelection.layerViaCopy();
      }
      return true;
    }

    if (
      event.shiftKey ||
      editor.pixelSelection.isQuickMask ||
      editor.selection.ids.length === 0
    ) {
      return true;
    }

    event.preventDefault();
    editor.nodes.duplicate();
    return true;
  }

  return false;
};

export const handleCanvasShortcutKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  if (editor.raster.cropSession) {
    if (key === "escape") {
      event.preventDefault();
      editor.raster.cancelCrop();
      return true;
    }

    if (key === "enter") {
      event.preventDefault();
      editor.raster.commitCrop();
      return true;
    }

    if (event.code !== "Space") {
      event.preventDefault();
      return true;
    }

    return false;
  }

  if (handlePixelSelectionModalKeyDown(editor, event, key)) {
    return true;
  }

  const currentTool = editor.tools.current;
  const toolOwnsEscape = Boolean(
    key === "escape" &&
    editor.tools.active === "pen" &&
    currentTool?.hasActiveSession?.()
  );

  if (handlePixelSelectionShortcutKeyDown(editor, event, key)) {
    return true;
  }

  if (
    currentTool?.hasActiveSession?.() &&
    !(event.metaKey || event.ctrlKey || event.altKey) &&
    handleToolShortcutKeyDown(editor, event)
  ) {
    return true;
  }

  if (handlePixelOperationShortcutKeyDown(editor, event, key)) {
    return true;
  }

  // WARNING: With Option held, macOS reports a composed character as key, so match event.code or this shortcut never fires (2026-12).
  if (
    (event.metaKey || event.ctrlKey) &&
    event.altKey &&
    !event.shiftKey &&
    event.code === "KeyG"
  ) {
    event.preventDefault();
    editor.appearance.masks.toggleClipping();
    return true;
  }

  if ((event.metaKey || event.ctrlKey) && !event.altKey && key === "g") {
    event.preventDefault();

    if (event.shiftKey) {
      editor.nodes.ungroup();
      return true;
    }

    editor.nodes.group();
    return true;
  }

  if (
    (event.metaKey || event.ctrlKey) &&
    event.shiftKey &&
    event.code === "Semicolon"
  ) {
    event.preventDefault();
    editor.selection.toggleSnapping();
    return true;
  }

  if ((event.metaKey || event.ctrlKey) && event.shiftKey && key === "n") {
    event.preventDefault();
    editor.nodes.addEmptyLayer();
    return true;
  }

  if (event.metaKey || event.ctrlKey || event.altKey) {
    return false;
  }

  if (handleFlipShortcutKeyDown(editor, event)) {
    return true;
  }

  if (handleQuickMaskKeyDown(editor, event, key)) {
    return true;
  }

  if (handleToolShortcutKeyDown(editor, event)) {
    return true;
  }

  if (handlePathPointNudgeShortcutKeyDown(editor, event)) {
    return true;
  }

  if (
    handlePathEditingEscapeShortcutKeyDown(editor, event, key, toolOwnsEscape)
  ) {
    return true;
  }

  if (event.code === "BracketLeft") {
    if (editor.selection.ids.length === 0) {
      return true;
    }

    event.preventDefault();
    editor.nodes.sendToBack();
    return true;
  }

  if (event.code === "BracketRight") {
    if (editor.selection.ids.length === 0) {
      return true;
    }

    event.preventDefault();
    editor.nodes.bringToFront();
    return true;
  }

  return handleDeleteShortcutKeyDown(editor, event, key);
};

const FLIP_SHORTCUT_AXES: Record<string, FlipAxis> = {
  KeyH: "horizontal",
  KeyV: "vertical",
};

const handleFlipShortcutKeyDown = (editor: Editor, event: KeyboardEvent) => {
  const axis = FLIP_SHORTCUT_AXES[event.code];

  if (!(event.shiftKey && axis && editor.selection.transform.canFlip())) {
    return false;
  }

  event.preventDefault();
  editor.selection.transform.flip(axis);
  return true;
};

export const handleKeyDown = (editor: Editor, event: KeyboardEvent) => {
  if (!editor.getIsFocused()) return;
  editor.viewport.stopFlight();
  const key = event.key.toLowerCase();
  const command = isHistoryShortcut(event, key) ? "history" : undefined;
  if (shouldIgnoreGlobalShortcutTarget(event.target, command)) return;

  if (
    editor.raster.cropSession &&
    handleCanvasShortcutKeyDown(editor, event, key)
  ) {
    return;
  }

  if (handleEditingShortcutKeyDown(editor, event, key)) {
    return;
  }

  if (handleCanvasShortcutKeyDown(editor, event, key)) {
    return;
  }

  if (editor.tools.current.onKeyDown({ event, key })) {
    event.preventDefault();
  }
};

const isHistoryShortcut = (event: KeyboardEvent, key: string) =>
  (event.metaKey || event.ctrlKey) &&
  !event.altKey &&
  (key === "z" || key === "y");

const handleToolShortcutKeyDown = (editor: Editor, event: KeyboardEvent) => {
  const shortcut = editor.tools.current?.getShortcuts?.()[event.code];

  if (!shortcut) {
    return false;
  }

  event.preventDefault();
  shortcut(event);
  return true;
};
