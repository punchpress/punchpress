import {
  adjustCharacterStyles,
  getKerningIndexes,
  getSelectedCharacterIndexes,
} from "../nodes/text/character-styles";

// Photoshop steps: 20/1000 em per press, 100 with Command.
const KERNING_STEP = 20;
const BASELINE_SHIFT_STEP = 20;
const LARGE_STEP_MULTIPLIER = 5;

/** Kerns the gap at the caret, or every gap inside the text selection. */
export const kern = (editor, amount: number) => {
  return adjustEditingCharacters(editor, "kerning", amount, getKerningIndexes);
};

/** Raises (positive) or lowers the selected characters' baseline. */
export const shiftBaseline = (editor, amount: number) => {
  return adjustEditingCharacters(
    editor,
    "baselineShift",
    amount,
    getSelectedCharacterIndexes
  );
};

/**
 * Option+Left/Right kerns; Option+Shift+Up/Down shifts the baseline. Command
 * makes each step five times larger.
 */
export const handleCharacterAdjustmentKeyDown = (editor, event) => {
  if (!(editor.editingNodeId && event.altKey)) {
    return false;
  }

  const multiplier = event.metaKey || event.ctrlKey ? LARGE_STEP_MULTIPLIER : 1;
  const kerningDirection = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  const baselineDirection = { ArrowDown: -1, ArrowUp: 1 }[event.key];

  if (kerningDirection && !event.shiftKey) {
    event.preventDefault();
    kern(editor, kerningDirection * KERNING_STEP * multiplier);
    return true;
  }

  if (baselineDirection && event.shiftKey) {
    event.preventDefault();
    shiftBaseline(editor, baselineDirection * BASELINE_SHIFT_STEP * multiplier);
    return true;
  }

  return false;
};

const adjustEditingCharacters = (editor, key, amount, getIndexes) => {
  const node = editor.editingNode;

  if (!(node && Number.isFinite(amount) && amount !== 0)) {
    return false;
  }

  const indexes = getIndexes(editor.editingText, editor.editingSelection);

  if (indexes.length === 0) {
    return false;
  }

  // Write straight to the store: `updateNode` would end the edit session,
  // and these changes belong to its history step.
  editor.getState().updateNodeById(node.id, {
    characterStyles: adjustCharacterStyles(
      { ...node, text: editor.editingText },
      indexes,
      key,
      amount
    ),
  });
  return true;
};
