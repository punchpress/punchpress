import {
  MODIFY_LIMITS,
  type ModifyCommand,
  shouldIgnoreGlobalShortcutTarget,
} from "@punchpress/engine";
import { useEffect, useRef } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { NumericDialog, type NumericDialogSpec } from "../numeric-dialog";
import {
  closeModifySelectionDialog,
  openModifySelectionDialog,
  useOpenModifySelectionDialog,
} from "./modify-selection-dialog-store";

const DIALOGS: Record<
  ModifyCommand,
  Omit<NumericDialogSpec, "defaultValue" | "max" | "min">
> = {
  border: { label: "Width", title: "Border Selection", unit: "pixels" },
  contract: {
    label: "Contract By",
    title: "Contract Selection",
    unit: "pixels",
  },
  expand: { label: "Expand By", title: "Expand Selection", unit: "pixels" },
  feather: {
    label: "Feather Radius",
    step: 0.1,
    title: "Feather Selection",
    unit: "pixels",
  },
  smooth: { label: "Sample Radius", title: "Smooth Selection", unit: "pixels" },
};

const FIRST_VALUES: Record<ModifyCommand, number> = {
  border: 10,
  contract: 5,
  expand: 5,
  feather: 5,
  smooth: 5,
};

/** Select > Modify dialogs. Shift+F6 opens Feather, as in Photoshop. */
export const ModifySelectionDialog = () => {
  const editor = useEditor();
  const command = useOpenModifySelectionDialog();
  // Photoshop reopens each dialog with the value it last applied.
  const lastValues = useRef({ ...FIRST_VALUES });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "F6" &&
        event.shiftKey &&
        !(event.metaKey || event.ctrlKey || event.altKey) &&
        !shouldIgnoreGlobalShortcutTarget(event.target) &&
        !editor.rasterCropSession &&
        editor.pixelSelection.isActive
      ) {
        event.preventDefault();
        openModifySelectionDialog("feather");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editor]);

  const spec = command
    ? {
        ...DIALOGS[command],
        ...MODIFY_LIMITS[command],
        defaultValue: lastValues.current[command],
      }
    : null;

  return (
    <NumericDialog
      onClose={closeModifySelectionDialog}
      onSubmit={(value) => {
        if (command) {
          lastValues.current[command] = value;
          editor.pixelSelection.modify(command, value);
        }
        closeModifySelectionDialog();
      }}
      spec={spec}
    />
  );
};
