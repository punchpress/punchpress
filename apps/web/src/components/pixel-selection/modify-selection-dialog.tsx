import type { ModifyCommand } from "@punchpress/engine";
import { useRef } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { shouldIgnoreGlobalShortcutTarget } from "@/platform/shortcut-target";
import { useWindowEvent } from "@/platform/use-window-event";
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

export const ModifySelectionDialog = () => {
  const editor = useEditor();
  const command = useOpenModifySelectionDialog();
  const lastValues = useRef({ ...FIRST_VALUES });

  useWindowEvent("keydown", (event) => {
    if (
      event.key === "F6" &&
      event.shiftKey &&
      !(event.metaKey || event.ctrlKey || event.altKey) &&
      !shouldIgnoreGlobalShortcutTarget(event.target) &&
      !editor.raster.cropSession &&
      editor.pixelSelection.isActive
    ) {
      event.preventDefault();
      openModifySelectionDialog("feather");
    }
  });

  const spec = command
    ? {
        ...DIALOGS[command],
        ...editor.pixelSelection.getModifyLimits(command),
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
