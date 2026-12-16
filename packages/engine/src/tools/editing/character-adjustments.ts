import type { NodeDocument, TextNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import {
  type CharacterStyle,
  getKerningIndexes,
  getSelectedCharacterIndexes,
  isTextNode,
  updateCharacterStyles,
} from "../../nodes";

type CharacterStyleKey = Exclude<keyof CharacterStyle, "alternate">;

const KERNING_STEP = 20;
const BASELINE_SHIFT_STEP = 20;
const LARGE_STEP_MULTIPLIER = 5;

export const kern = (editor: Editor, amount: number) => {
  return updateEditingCharacters(editor, "kerning", (value) => value + amount);
};

export const shiftBaseline = (editor: Editor, amount: number) => {
  return updateEditingCharacters(
    editor,
    "baselineShift",
    (value) => value + amount
  );
};

export const getCharacterStyle = (editor: Editor, key: CharacterStyleKey) => {
  if (editor.tools.textEditing.nodeId) {
    const indexes = getEditingIndexes(editor, key);
    const node = editor.tools.textEditing.node;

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

  if (editor.tools.textEditing.nodeId) {
    return updateEditingCharacters(editor, key, () => value);
  }

  const nodes = key === "baselineShift" ? getSelectedTextNodes(editor) : [];

  if (nodes.length === 0) {
    return false;
  }

  editor.nodes.updateMany(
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

export const handleCharacterAdjustmentKeyDown = (
  editor: Editor,
  event: CharacterAdjustmentKeyEvent
) => {
  if (!(editor.tools.textEditing.nodeId && event.altKey)) {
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

  return getIndexes(
    editor.tools.textEditing.text,
    editor.tools.textEditing.selection
  );
};

const getSelectedTextNodes = (editor: Editor): TextNodeDocument[] => {
  return editor.selection.ids
    .map((nodeId: string) => editor.nodes.get(nodeId))
    .filter((node: NodeDocument | null): node is TextNodeDocument =>
      isTextNode(node)
    );
};

const updateEditingCharacters = (
  editor: Editor,
  key: CharacterStyleKey,
  update: (value: number) => number
) => {
  const node = editor.tools.textEditing.node;
  const indexes = getEditingIndexes(editor, key);

  if (!node || indexes.length === 0) {
    return false;
  }

  editor.getState().updateNodeById(node.id, {
    characterStyles: updateCharacterStyles(
      { ...node, text: editor.tools.textEditing.text },
      indexes,
      key,
      update
    ),
  });
  return true;
};
