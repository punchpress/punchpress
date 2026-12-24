import type {
  DesktopEditorMenuState,
  DesktopEditorCommand,
  DesktopPixelSelectionCommand,
} from "@punchpress/desktop-ipc";
import type { MenuItemConstructorOptions } from "electron";

type SendEditorCommand = (command: DesktopEditorCommand) => void;

type PixelSelectionMenuEntry = [
  command: DesktopPixelSelectionCommand,
  label: string,
  accelerator?: string,
];

const SELECT_MENU: (PixelSelectionMenuEntry | "separator")[] = [
  ["select.all", "All"],
  ["select.deselect", "Deselect", "CmdOrCtrl+D"],
  ["select.reselect", "Reselect", "CmdOrCtrl+Shift+D"],
  ["select.inverse", "Inverse", "CmdOrCtrl+Shift+I"],
  "separator",
  ["select.color-range", "Color Range..."],
  ["select.subject", "Select Subject"],
  "separator",
];

const MODIFY_MENU: PixelSelectionMenuEntry[] = [
  ["select.modify.feather", "Feather...", "Shift+F6"],
  ["select.modify.expand", "Expand..."],
  ["select.modify.contract", "Contract..."],
  ["select.modify.smooth", "Smooth..."],
  ["select.modify.border", "Border..."],
];

const SELECT_MENU_TAIL: (PixelSelectionMenuEntry | "separator")[] = [
  ["select.transform", "Transform Selection"],
  "separator",
  ["select.quick-mask", "Edit in Quick Mask Mode", "Q"],
  "separator",
  ["select.save", "Save Selection..."],
  ["select.load", "Load Selection..."],
];

export const buildSelectSubmenu = (
  appMenuState: DesktopEditorMenuState | null,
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
  appMenuState: DesktopEditorMenuState | null,
  sendEditorCommand: SendEditorCommand
): MenuItemConstructorOptions[] => [
  buildPixelSelectionItem(
    ["image.brightness", "Brightness / Contrast…"],
    appMenuState,
    sendEditorCommand
  ),
  buildPixelSelectionItem(
    ["image.hue", "Hue / Saturation…"],
    appMenuState,
    sendEditorCommand
  ),
  buildPixelSelectionItem(
    ["image.levels", "Levels…"],
    appMenuState,
    sendEditorCommand
  ),
  { type: "separator" },
  buildPixelSelectionItem(
    ["image.crop", "Crop"],
    appMenuState,
    sendEditorCommand
  ),
];

export const buildFillMenuItem = (
  appMenuState: DesktopEditorMenuState | null,
  sendEditorCommand: SendEditorCommand
) =>
  buildPixelSelectionItem(
    ["edit.fill", "Fill...", "Shift+F5"],
    appMenuState,
    sendEditorCommand
  );

export const buildPixelSelectionItem = (
  [command, label, accelerator]: PixelSelectionMenuEntry,
  appMenuState: DesktopEditorMenuState | null,
  sendEditorCommand: SendEditorCommand
): MenuItemConstructorOptions => ({
  accelerator,
  click: () => sendEditorCommand({ command, type: "pixel-selection" }),
  enabled: appMenuState?.pixelSelectionCommands?.[command] ?? false,
  label,
  // WARNING: Without this, Linux and Windows run the menu item from its shortcut and skip the editor's text-field guards (2026-12).
  registerAccelerator: false,
});
