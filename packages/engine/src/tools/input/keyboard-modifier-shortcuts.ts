import type { Editor } from "../../editor";
import { shouldIgnoreGlobalShortcutTarget } from "../../nodes";

export const handlePenDirectSelectionModifierDown = (
  editor: Editor,
  event: KeyboardEvent
) => {
  if (
    !editor.getIsFocused() ||
    shouldIgnoreGlobalShortcutTarget(event.target) ||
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
    shouldIgnoreGlobalShortcutTarget(event.target) ||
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
    shouldIgnoreGlobalShortcutTarget(event.target)
  ) {
    return;
  }

  event.preventDefault();
  if (editor.getState().spacePressed) {
    return;
  }

  editor.viewport.setInteracting(false);
  editor.getState().setSpacePressed(true);
};

export const handleSpaceUp = (editor: Editor, event: KeyboardEvent) => {
  if (event.code !== "Space") {
    return;
  }

  editor.getState().setSpacePressed(false);
};

export const handleBlur = (editor: Editor) => {
  editor.viewport.setInteracting(false);
  editor.getState().setPenDirectSelectionModifierPressed(false);
  editor.getState().setPenPointTypeToggleModifierPressed(false);
  editor.getState().setSpacePressed(false);
};
