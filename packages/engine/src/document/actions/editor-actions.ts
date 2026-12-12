import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";

// Host-facing commands over existing editor methods. `kbd` is display data
// ("mod" is Cmd on macOS, Ctrl elsewhere) and matches `keyboard-shortcuts.ts`.
export interface EditorAction {
  id: string;
  isChecked?: (editor: Editor) => boolean;
  isEnabled: (editor: Editor) => boolean;
  kbd: string;
  label: string;
  run: (editor: Editor) => void;
}

const hasSelection = (editor: Editor) => editor.selectedNodeIds.length > 0;

// Grouping needs two or more siblings.
const canGroup = (editor: Editor) => {
  const parentIds = new Set(
    editor.selectedNodeIds.map((nodeId: string) => {
      return editor.getNode(nodeId)?.parentId || ROOT_PARENT_ID;
    })
  );

  return editor.selectedNodeIds.length > 1 && parentIds.size === 1;
};

export const ACTIONS: readonly EditorAction[] = [
  {
    id: "undo",
    isEnabled: (editor) => editor.canUndo,
    kbd: "mod+z",
    label: "Undo",
    run: (editor) => editor.undo(),
  },
  {
    id: "redo",
    isEnabled: (editor) => editor.canRedo,
    kbd: "mod+shift+z",
    label: "Redo",
    run: (editor) => editor.redo(),
  },
  {
    id: "delete",
    isEnabled: hasSelection,
    kbd: "backspace",
    label: "Delete",
    run: (editor) => editor.deleteSelected(),
  },
  {
    id: "duplicate",
    isEnabled: hasSelection,
    kbd: "mod+j",
    label: "Duplicate",
    run: (editor) => editor.duplicate(),
  },
  {
    id: "group",
    isEnabled: canGroup,
    kbd: "mod+g",
    label: "Group",
    run: (editor) => editor.groupSelected(),
  },
  {
    id: "ungroup",
    isEnabled: (editor) =>
      editor.selectedNodeIds.length === 1 &&
      editor.isGroupNode(editor.selectedNodeIds[0]),
    kbd: "mod+shift+g",
    label: "Ungroup",
    run: (editor) => editor.ungroup(),
  },
  {
    id: "bring-to-front",
    isEnabled: hasSelection,
    kbd: "]",
    label: "Bring to front",
    run: (editor) => editor.bringToFront(),
  },
  {
    id: "send-to-back",
    isEnabled: hasSelection,
    kbd: "[",
    label: "Send to back",
    run: (editor) => editor.sendToBack(),
  },
  {
    id: "flip-horizontal",
    isEnabled: (editor) => editor.canFlip(),
    kbd: "shift+h",
    label: "Flip horizontal",
    run: (editor) => editor.flip("horizontal"),
  },
  {
    id: "flip-vertical",
    isEnabled: (editor) => editor.canFlip(),
    kbd: "shift+v",
    label: "Flip vertical",
    run: (editor) => editor.flip("vertical"),
  },
  {
    id: "toggle-snapping",
    isChecked: (editor) => editor.snappingEnabled,
    isEnabled: () => true,
    kbd: "mod+shift+;",
    label: "Snapping",
    run: (editor) => editor.toggleSnapping(),
  },
];
