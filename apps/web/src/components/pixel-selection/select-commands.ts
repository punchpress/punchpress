import type { Editor, ModifyCommand } from "@punchpress/engine";
import { PipetteIcon, ScanFaceIcon } from "lucide-react";
import { showToast, toastManager } from "@/components/ui/toast";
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
 * Select menu commands. The ids are stable for the command palette and
 * the desktop menu.
 */
export const SELECT_COMMANDS = [
  {
    icon: PipetteIcon,
    id: "select.color-range",
    keywords: ["select", "color range", "pixels", "eyedropper"],
    label: "Color Range…",
    shortcut: undefined,
    run: (editor: Editor) => {
      if (!editor.pixelSelection.colorRange.open()) {
        showToast({ message: "Pick a layer on a Frame or a Raster first." });
      }
    },
  },
  {
    icon: ScanFaceIcon,
    id: "select.subject",
    keywords: ["select", "subject", "cut out", "pixels"],
    label: "Select Subject",
    shortcut: undefined,
    run: async (editor: Editor) => {
      const loading = showToast({
        message: "Selecting subject…",
        timeout: 0,
        type: "loading",
      });

      try {
        const selected = await editor.pixelSelection.selectSubject();

        if (!selected) {
          showToast({ message: "Could not find a subject to select." });
        }
      } catch {
        showToast({ message: "Select Subject failed.", type: "error" });
      } finally {
        toastManager.close(loading);
      }
    },
  },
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
