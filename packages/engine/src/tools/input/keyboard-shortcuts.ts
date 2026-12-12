import type { Editor } from "../../editor";
import {
  isInputElement,
  shouldIgnoreGlobalShortcutTarget,
} from "../../nodes/primitives/dom";
import { resolvePixelTarget } from "../../raster/pixel-selection/pixel-target";
import type { FlipAxis } from "../../selection/transform/flip-selection";
import {
  handleDeleteShortcutKeyDown,
  handlePathEditingEscapeShortcutKeyDown,
  handlePathPointNudgeShortcutKeyDown,
} from "./path-editing-shortcuts";
import { handlePixelOperationShortcutKeyDown } from "./pixel-operation-shortcuts";
import {
  handlePixelSelectionModalKeyDown,
  handlePixelSelectionShortcutKeyDown,
  handleQuickMaskKeyDown,
} from "./pixel-selection-shortcuts";

export const handleEditingShortcutKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  if (handlePixelSelectionModalKeyDown(editor, event, key)) {
    return true;
  }

  if ((event.metaKey || event.ctrlKey) && !event.altKey && key === "z") {
    event.preventDefault();

    if (event.shiftKey) {
      editor.redo();
      return true;
    }

    editor.undo();
    return true;
  }

  if ((event.metaKey || event.ctrlKey) && !event.altKey && key === "y") {
    event.preventDefault();
    editor.redo();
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

    // Layer via Cut needs selected Raster pixels, and Quick Mask edits the
    // selection, so neither falls back to duplicating the layer.
    if (
      event.shiftKey ||
      editor.pixelSelection.isQuickMask ||
      editor.selectedNodeIds.length === 0
    ) {
      return true;
    }

    event.preventDefault();
    editor.duplicate();
    return true;
  }

  return false;
};

export const handleCanvasShortcutKeyDown = (
  editor: Editor,
  event: KeyboardEvent,
  key: string
) => {
  if (editor.rasterCropSession) {
    if (key === "escape") {
      event.preventDefault();
      editor.cancelCrop();
      return true;
    }

    if (key === "enter") {
      event.preventDefault();
      editor.commitCrop();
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

  const currentTool = editor.currentTool;
  const toolOwnsEscape = Boolean(
    key === "escape" &&
    editor.activeTool === "pen" &&
    currentTool?.hasActiveSession?.()
  );

  if (handlePixelSelectionShortcutKeyDown(editor, event, key)) {
    return true;
  }

  // A tool mid-gesture (an open lasso path) owns its keys over Delete/Fill.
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

  // ⌥⌘G. With ⌥ held, macOS reports a composed `key`, so match the code.
  if (
    (event.metaKey || event.ctrlKey) &&
    event.altKey &&
    !event.shiftKey &&
    event.code === "KeyG"
  ) {
    event.preventDefault();
    editor.toggleClipping();
    return true;
  }

  if ((event.metaKey || event.ctrlKey) && !event.altKey && key === "g") {
    event.preventDefault();

    if (event.shiftKey) {
      editor.ungroup();
      return true;
    }

    editor.groupSelected();
    return true;
  }

  if (
    (event.metaKey || event.ctrlKey) &&
    event.shiftKey &&
    event.code === "Semicolon"
  ) {
    event.preventDefault();
    editor.toggleSnapping();
    return true;
  }

  if ((event.metaKey || event.ctrlKey) && event.shiftKey && key === "n") {
    event.preventDefault();
    editor.addEmptyLayer();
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
    if (editor.selectedNodeIds.length === 0) {
      return true;
    }

    event.preventDefault();
    editor.sendToBack();
    return true;
  }

  if (event.code === "BracketRight") {
    if (editor.selectedNodeIds.length === 0) {
      return true;
    }

    event.preventDefault();
    editor.bringToFront();
    return true;
  }

  return handleDeleteShortcutKeyDown(editor, event, key);
};

const FLIP_SHORTCUT_AXES: Record<string, FlipAxis> = {
  KeyH: "horizontal",
  KeyV: "vertical",
};

// Shift+H / Shift+V flip when something flippable is selected; otherwise the
// keys fall through to the H and V tool shortcuts.
const handleFlipShortcutKeyDown = (editor: Editor, event: KeyboardEvent) => {
  const axis = FLIP_SHORTCUT_AXES[event.code];

  if (!(event.shiftKey && axis && editor.canFlip())) {
    return false;
  }

  event.preventDefault();
  editor.flip(axis);
  return true;
};

export const handleKeyDown = (editor: Editor, event: KeyboardEvent) => {
  if (
    !editor.getIsFocused() ||
    shouldIgnoreGlobalShortcutTarget(event.target)
  ) {
    return;
  }

  const key = event.key.toLowerCase();
  if (
    editor.rasterCropSession &&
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

  if (editor.currentTool.onKeyDown({ event, key })) {
    event.preventDefault();
  }
};

export const handlePenDirectSelectionModifierDown = (
  editor: Editor,
  event: KeyboardEvent
) => {
  if (
    !editor.getIsFocused() ||
    isInputElement(event.target) ||
    (event.code !== "MetaLeft" && event.code !== "MetaRight")
  ) {
    return;
  }

  editor.getState().setPenDirectSelectionModifierPressed(true);
};

export const handlePenDirectSelectionModifierUp = (
  editor: Editor,
  event: KeyboardEvent
) => {
  if (
    event.code !== "MetaLeft" &&
    event.code !== "MetaRight" &&
    event.key !== "Meta"
  ) {
    return;
  }

  editor.getState().setPenDirectSelectionModifierPressed(false);
};

export const handlePenPointTypeToggleModifierDown = (
  editor: Editor,
  event: KeyboardEvent
) => {
  if (
    !editor.getIsFocused() ||
    isInputElement(event.target) ||
    (event.code !== "AltLeft" && event.code !== "AltRight")
  ) {
    return;
  }

  editor.getState().setPenPointTypeToggleModifierPressed(true);
};

export const handlePenPointTypeToggleModifierUp = (
  editor: Editor,
  event: KeyboardEvent
) => {
  if (
    event.code !== "AltLeft" &&
    event.code !== "AltRight" &&
    event.key !== "Alt"
  ) {
    return;
  }

  editor.getState().setPenPointTypeToggleModifierPressed(false);
};

export const handleSpaceDown = (editor: Editor, event: KeyboardEvent) => {
  if (
    !editor.getIsFocused() ||
    event.code !== "Space" ||
    isInputElement(event.target)
  ) {
    return;
  }

  event.preventDefault();
  if (editor.getState().spacePressed) {
    return;
  }

  editor.setViewportInteracting(false);
  editor.getState().setSpacePressed(true);
};

export const handleSpaceUp = (editor: Editor, event: KeyboardEvent) => {
  if (event.code !== "Space") {
    return;
  }

  editor.getState().setSpacePressed(false);
};

export const handleBlur = (editor: Editor) => {
  // A pointer released outside the window never ends a held viewport
  // interaction (zoom scrub), so blur settles the camera.
  editor.setViewportInteracting(false);
  editor.getState().setPenDirectSelectionModifierPressed(false);
  editor.getState().setPenPointTypeToggleModifierPressed(false);
  editor.getState().setSpacePressed(false);
};

const handleToolShortcutKeyDown = (editor: Editor, event: KeyboardEvent) => {
  const shortcut = editor.currentTool?.getShortcuts?.()[event.code];

  if (!shortcut) {
    return false;
  }

  event.preventDefault();
  shortcut(event);
  return true;
};
