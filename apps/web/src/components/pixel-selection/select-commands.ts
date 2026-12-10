import type { Editor, ModifyCommand } from "@punchpress/engine";
import { openModifySelectionDialog } from "./modify-selection-dialog-store";

// Declared before the table, which calls it while the module loads.
const modify = <Id extends string>(
  id: Id,
  command: ModifyCommand,
  label: string,
  shortcut?: string
) => ({
  id,
  keywords: ["selection", "modify", command],
  label,
  run: (editor: Editor) => {
    if (!editor.pixelSelection.isActive) {
      return false;
    }

    openModifySelectionDialog(command);
    return true;
  },
  shortcut,
});

/**
 * Select menu commands owned by Modify, Transform Selection, and Quick
 * Mask. The ids are stable for the command palette and the desktop menu.
 */
export const SELECT_COMMANDS = [
  modify("select.modify.feather", "feather", "Feather…", "⇧F6"),
  modify("select.modify.expand", "expand", "Expand…"),
  modify("select.modify.contract", "contract", "Contract…"),
  modify("select.modify.smooth", "smooth", "Smooth…"),
  modify("select.modify.border", "border", "Border…"),
  {
    id: "select.transform",
    keywords: ["selection", "scale", "rotate", "resize"],
    label: "Transform Selection",
    run: (editor: Editor) => editor.pixelSelection.transform.begin(),
    shortcut: undefined,
  },
  {
    id: "select.quick-mask",
    keywords: ["selection", "mask", "paint"],
    label: "Edit in Quick Mask Mode",
    run: (editor: Editor) => editor.pixelSelection.toggleQuickMask(),
    shortcut: "Q",
  },
] as const;

export type SelectCommandId = (typeof SELECT_COMMANDS)[number]["id"];

export const runSelectCommand = (editor: Editor, id: SelectCommandId) =>
  SELECT_COMMANDS.find((command) => command.id === id)?.run(editor) ?? false;
