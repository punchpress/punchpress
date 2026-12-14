import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

export interface EditorAction {
  id: string;
  isChecked?: (editor: Editor) => boolean;
  isEnabled: (editor: Editor) => boolean;
  kbd: string;
  label: string;
  run: (editor: Editor) => void;
}

const hasSelection = (editor: Editor) => editor.selection.ids.length > 0;

const canGroup = (editor: Editor) => {
  const parentIds = new Set(
    editor.selection.ids.map((nodeId: string) => {
      return editor.nodes.get(nodeId)?.parentId || ROOT_PARENT_ID;
    })
  );

  return editor.selection.ids.length > 1 && parentIds.size === 1;
};

export const ACTIONS: readonly EditorAction[] = [
  {
    id: "undo",
    isEnabled: (editor) => editor.history.canUndo,
    kbd: "mod+z",
    label: "Undo",
    run: (editor) => editor.history.undo(),
  },
  {
    id: "redo",
    isEnabled: (editor) => editor.history.canRedo,
    kbd: "mod+shift+z",
    label: "Redo",
    run: (editor) => editor.history.redo(),
  },
  {
    id: "delete",
    isEnabled: hasSelection,
    kbd: "backspace",
    label: "Delete",
    run: (editor) => editor.nodes.deleteSelected(),
  },
  {
    id: "duplicate",
    isEnabled: hasSelection,
    kbd: "mod+j",
    label: "Duplicate",
    run: (editor) => editor.nodes.duplicate(),
  },
  {
    id: "group",
    isEnabled: canGroup,
    kbd: "mod+g",
    label: "Group",
    run: (editor) => editor.nodes.group(),
  },
  {
    id: "ungroup",
    isEnabled: (editor) =>
      editor.selection.ids.length === 1 &&
      editor.nodes.isGroup(editor.selection.ids[0]),
    kbd: "mod+shift+g",
    label: "Ungroup",
    run: (editor) => editor.nodes.ungroup(),
  },
  {
    id: "bring-to-front",
    isEnabled: hasSelection,
    kbd: "]",
    label: "Bring to front",
    run: (editor) => editor.nodes.bringToFront(),
  },
  {
    id: "send-to-back",
    isEnabled: hasSelection,
    kbd: "[",
    label: "Send to back",
    run: (editor) => editor.nodes.sendToBack(),
  },
  {
    id: "flip-horizontal",
    isEnabled: (editor) => editor.selection.transform.canFlip(),
    kbd: "shift+h",
    label: "Flip horizontal",
    run: (editor) => editor.selection.transform.flip("horizontal"),
  },
  {
    id: "flip-vertical",
    isEnabled: (editor) => editor.selection.transform.canFlip(),
    kbd: "shift+v",
    label: "Flip vertical",
    run: (editor) => editor.selection.transform.flip("vertical"),
  },
  {
    id: "toggle-snapping",
    isChecked: (editor) => editor.selection.snappingEnabled,
    isEnabled: () => true,
    kbd: "mod+shift+;",
    label: "Snapping",
    run: (editor) => editor.selection.toggleSnapping(),
  },
];
