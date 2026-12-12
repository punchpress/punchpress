import type { NodeDocument, TextNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { isTextNode } from "../../nodes/node-tree";
import {
  type CharacterStyle,
  getKerningIndexes,
  getSelectedCharacterIndexes,
  updateCharacterStyles,
} from "../../nodes/text/character-styles";

type CharacterStyleKey = keyof CharacterStyle;

// Photoshop steps: 20/1000 em per press, 100 with Command.
const KERNING_STEP = 20;
const BASELINE_SHIFT_STEP = 20;
const LARGE_STEP_MULTIPLIER = 5;

/** Kerns the gap at the caret, or the space after each selected glyph. */
export const kern = (editor: Editor, amount: number) => {
  return updateEditingCharacters(editor, "kerning", (value) => value + amount);
};

/** Raises (positive) or lowers the selected glyphs' baseline. */
export const shiftBaseline = (editor: Editor, amount: number) => {
  return updateEditingCharacters(
    editor,
    "baselineShift",
    (value) => value + amount
  );
};

/**
 * The panel value for a character style. While editing it reads the caret
 * gap or selected glyphs; otherwise baseline shift covers the whole layer and
 * kerning, which needs a caret, is unavailable.
 */
export const getCharacterStyle = (editor: Editor, key: CharacterStyleKey) => {
  if (editor.editingNodeId) {
    const indexes = getEditingIndexes(editor, key);
    const node = editor.editingNode;

    return {
      enabled: indexes.length > 0,
      value:
        node?.type === "text"
          ? (node.characterStyles?.[indexes[0]]?.[key] ?? 0)
          : 0,
    };
  }

  const node = getSelectedTextNodes(editor)[0];

  return key === "kerning" || !node
    ? { enabled: false, value: 0 }
    : { enabled: true, value: node.characterStyles?.[0]?.[key] ?? 0 };
};

export const setCharacterStyle = (
  editor: Editor,
  key: CharacterStyleKey,
  value: number
) => {
  if (!Number.isFinite(value)) {
    return false;
  }

  if (editor.editingNodeId) {
    return updateEditingCharacters(editor, key, () => value);
  }

  const nodes = key === "baselineShift" ? getSelectedTextNodes(editor) : [];

  if (nodes.length === 0) {
    return false;
  }

  editor.updateNodes(
    nodes.map((node) => node.id),
    (node: NodeDocument) => {
      if (!isTextNode(node)) {
        return {};
      }

      return {
        characterStyles: updateCharacterStyles(
          node,
          [...node.text].map((_, index) => index),
          key,
          () => value
        ),
      };
    }
  );
  return true;
};

export interface CharacterAdjustmentKeyEvent {
  altKey?: boolean;
  ctrlKey?: boolean;
  key: string;
  metaKey?: boolean;
  preventDefault: () => void;
  shiftKey?: boolean;
}

/**
 * Option+Left/Right kerns; Option+Shift+Up/Down shifts the baseline. Command
 * makes each step five times larger.
 */
export const handleCharacterAdjustmentKeyDown = (
  editor: Editor,
  event: CharacterAdjustmentKeyEvent
) => {
  if (!(editor.editingNodeId && event.altKey)) {
    return false;
  }

  const multiplier = event.metaKey || event.ctrlKey ? LARGE_STEP_MULTIPLIER : 1;
  const kerningDirections: Record<string, number> = {
    ArrowLeft: -1,
    ArrowRight: 1,
  };
  const baselineDirections: Record<string, number> = {
    ArrowDown: -1,
    ArrowUp: 1,
  };
  const kerningDirection = kerningDirections[event.key];
  const baselineDirection = baselineDirections[event.key];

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

const getEditingIndexes = (editor: Editor, key: CharacterStyleKey) => {
  const getIndexes =
    key === "kerning" ? getKerningIndexes : getSelectedCharacterIndexes;

  return getIndexes(editor.editingText, editor.editingSelection);
};

const getSelectedTextNodes = (editor: Editor): TextNodeDocument[] => {
  return editor.selectedNodeIds
    .map((nodeId: string) => editor.getNode(nodeId))
    .filter((node: NodeDocument | null): node is TextNodeDocument =>
      isTextNode(node)
    );
};

const updateEditingCharacters = (
  editor: Editor,
  key: CharacterStyleKey,
  update: (value: number) => number
) => {
  const node = editor.editingNode;
  const indexes = getEditingIndexes(editor, key);

  if (!node || indexes.length === 0) {
    return false;
  }

  // Write straight to the store: `updateNode` would end the edit session,
  // and these changes belong to its history step.
  editor.getState().updateNodeById(node.id, {
    characterStyles: updateCharacterStyles(
      { ...node, text: editor.editingText },
      indexes,
      key,
      update
    ),
  });
  return true;
};
