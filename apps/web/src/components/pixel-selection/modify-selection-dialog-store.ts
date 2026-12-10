import type { ModifyCommand } from "@punchpress/engine";
import { useSyncExternalStore } from "react";

// Which Select > Modify dialog is open. Commands open it from the palette,
// the desktop menu, and Shift+F6; the dialog host renders it.
let openCommand: ModifyCommand | null = null;
const listeners = new Set<() => void>();

const setOpenCommand = (command: ModifyCommand | null) => {
  openCommand = command;
  for (const listener of listeners) {
    listener();
  }
};

export const openModifySelectionDialog = (command: ModifyCommand) =>
  setOpenCommand(command);

export const closeModifySelectionDialog = () => setOpenCommand(null);

export const useOpenModifySelectionDialog = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => openCommand,
    () => null
  );
