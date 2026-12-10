import type { MenuItemConstructorOptions } from "electron";
import type {
  DesktopAppMenuState,
  DesktopEditorCommand,
  DesktopPixelSelectionCommand,
} from "./app-menu-types.js";

type SendEditorCommand = (command: DesktopEditorCommand) => void;

type PixelSelectionMenuEntry = [
  command: DesktopPixelSelectionCommand,
  label: string,
  accelerator?: string,
];

const SELECT_MENU: (PixelSelectionMenuEntry | "separator")[] = [
  ["select-all", "All", "CmdOrCtrl+A"],
  ["deselect", "Deselect", "CmdOrCtrl+D"],
  ["reselect", "Reselect", "CmdOrCtrl+Shift+D"],
  ["inverse", "Inverse", "CmdOrCtrl+Shift+I"],
  "separator",
  ["color-range", "Color Range..."],
  ["select-subject", "Select Subject"],
  "separator",
];

const MODIFY_MENU: PixelSelectionMenuEntry[] = [
  ["feather", "Feather...", "Shift+F6"],
  ["expand", "Expand..."],
  ["contract", "Contract..."],
  ["smooth", "Smooth..."],
  ["border", "Border..."],
];

const SELECT_MENU_TAIL: (PixelSelectionMenuEntry | "separator")[] = [
  ["transform-selection", "Transform Selection"],
  "separator",
  ["quick-mask", "Edit in Quick Mask Mode", "Q"],
  "separator",
  ["save-selection", "Save Selection..."],
  ["load-selection", "Load Selection..."],
];

export const buildSelectSubmenu = (
  appMenuState: DesktopAppMenuState | null,
  sendEditorCommand: SendEditorCommand
): MenuItemConstructorOptions[] => {
  const toItem = (
    entry: PixelSelectionMenuEntry | "separator"
  ): MenuItemConstructorOptions =>
    entry === "separator"
      ? { type: "separator" }
      : buildPixelSelectionItem(entry, appMenuState, sendEditorCommand);
  const modifySubmenu = MODIFY_MENU.map(toItem);

  return [
    ...SELECT_MENU.map(toItem),
    {
      enabled: modifySubmenu.some((item) => item.enabled),
      label: "Modify",
      submenu: modifySubmenu,
    },
    ...SELECT_MENU_TAIL.map(toItem),
  ];
};

export const buildImageSubmenu = (
  appMenuState: DesktopAppMenuState | null,
  sendEditorCommand: SendEditorCommand
): MenuItemConstructorOptions[] => [
  buildPixelSelectionItem(["crop", "Crop"], appMenuState, sendEditorCommand),
];

export const buildFillMenuItem = (
  appMenuState: DesktopAppMenuState | null,
  sendEditorCommand: SendEditorCommand
) =>
  buildPixelSelectionItem(
    ["fill", "Fill...", "Shift+F5"],
    appMenuState,
    sendEditorCommand
  );

// The editor owns these shortcuts so they also work in the browser.
const buildPixelSelectionItem = (
  [command, label, accelerator]: PixelSelectionMenuEntry,
  appMenuState: DesktopAppMenuState | null,
  sendEditorCommand: SendEditorCommand
): MenuItemConstructorOptions => ({
  accelerator,
  click: () => sendEditorCommand({ command, type: "pixel-selection" }),
  enabled: appMenuState?.pixelSelectionCommands?.[command] ?? false,
  label,
  registerAccelerator: false,
});
