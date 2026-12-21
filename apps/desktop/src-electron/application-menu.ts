import path from "node:path";
import type {
  DesktopAppMenuState,
  DesktopDocumentCommand,
  DesktopEditorCommand,
} from "@punchpress/desktop-ipc";
import { Menu, type MenuItemConstructorOptions } from "electron";
import { buildObjectSubmenu } from "./object-menu.js";
import {
  buildFillMenuItem,
  buildPixelSelectionItem,
  buildImageSubmenu,
  buildSelectSubmenu,
} from "./pixel-selection-menus.js";
import { getRecentDocuments } from "./recent-documents.js";
import { studioMenus } from "./studio-menus.js";

interface InstallApplicationMenuOptions {
  appMenuState: DesktopAppMenuState | null;
  checkForUpdates: () => void;
  clearRecentDocumentsFromMenu: () => Promise<void>;
  openRecentDocumentFromMenu: (filePath: string) => Promise<void>;
  sendDocumentCommand: (command: DesktopDocumentCommand) => void;
  sendEditorCommand: (command: DesktopEditorCommand) => void;
}

const buildOpenRecentSubmenu = async ({
  clearRecentDocumentsFromMenu,
  openRecentDocumentFromMenu,
}: Pick<
  InstallApplicationMenuOptions,
  "clearRecentDocumentsFromMenu" | "openRecentDocumentFromMenu"
>): Promise<MenuItemConstructorOptions[]> => {
  const recentDocuments = (await getRecentDocuments()).slice(0, 10);

  if (recentDocuments.length === 0) {
    return [
      {
        enabled: false,
        label: "No Recent Documents",
      },
    ];
  }

  const duplicateRecentDocumentNames = new Set(
    recentDocuments
      .map((recentDocument) => recentDocument.fileName)
      .filter((fileName, index, fileNames) => {
        return fileNames.indexOf(fileName) !== index;
      })
  );

  return [
    ...recentDocuments.map((recentDocument) => ({
      click: () => {
        openRecentDocumentFromMenu(recentDocument.filePath).catch((error) => {
          console.error(error);
        });
      },
      label: recentDocument.fileName,
      sublabel: duplicateRecentDocumentNames.has(recentDocument.fileName)
        ? path.dirname(recentDocument.filePath)
        : undefined,
    })),
    { type: "separator" },
    {
      click: () => {
        clearRecentDocumentsFromMenu().catch((error) => {
          console.error(error);
        });
      },
      label: "Clear Recent",
    },
  ];
};

let revision = 0;

export const installApplicationMenu = async ({
  appMenuState: snapshot,
  checkForUpdates,
  clearRecentDocumentsFromMenu,
  openRecentDocumentFromMenu,
  sendDocumentCommand,
  sendEditorCommand,
}: InstallApplicationMenuOptions) => {
  const request = ++revision;
  const appMenuState = snapshot?.editor ?? null;
  const openRecentSubmenu = await buildOpenRecentSubmenu({
    clearRecentDocumentsFromMenu,
    openRecentDocumentFromMenu,
  });
  if (request !== revision) return;
  const {
    action,
    command,
    editing,
    view,
    windows,
    tools,
    destinations,
    type,
    layers,
  } = studioMenus(snapshot, sendEditorCommand);
  const template: MenuItemConstructorOptions[] = [
    {
      label: "PunchPress",
      submenu: [
        { role: "about" },
        { label: "Check for Updates...", click: checkForUpdates },
        { type: "separator" },
        command("settings", "Settings…", "CmdOrCtrl+,"),
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideOthers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "File",
      submenu: [
        {
          accelerator: "CmdOrCtrl+N",
          click: () => sendDocumentCommand("new"),
          label: "New",
        },
        {
          accelerator: "CmdOrCtrl+O",
          click: () => sendDocumentCommand("open"),
          label: "Open...",
        },
        {
          click: () => sendDocumentCommand("open-folder"),
          label: "Open Folder...",
        },
        { label: "Open Recent", submenu: openRecentSubmenu },
        { type: "separator" },
        command(
          "close",
          "Close",
          "CmdOrCtrl+W",
          !!snapshot?.workspace?.closable
        ),
        {
          accelerator: "CmdOrCtrl+S",
          enabled: editing,
          click: () => sendDocumentCommand("save"),
          label: "Save",
        },
        {
          accelerator: "CmdOrCtrl+Shift+S",
          enabled: editing,
          click: () => sendDocumentCommand("save-as"),
          label: "Save As...",
        },
        {
          enabled: editing,
          click: () => sendDocumentCommand("save-folder"),
          label: "Save as Folder...",
        },
        { type: "separator" },
        {
          enabled: editing,
          click: () => sendDocumentCommand("import-svg"),
          label: "Import SVG...",
        },
        {
          accelerator: "CmdOrCtrl+Alt+Shift+S",
          enabled: editing,
          click: () => sendDocumentCommand("export"),
          label: "Export...",
        },
        { label: "Send To", submenu: destinations },
      ],
    },
    {
      label: "Edit",
      submenu: [
        {
          accelerator: "CmdOrCtrl+Z",
          click: () =>
            sendEditorCommand({
              action: "undo",
              type: "history",
            }),
          label: "Undo",
        },
        {
          accelerator: "CmdOrCtrl+Shift+Z",
          click: () =>
            sendEditorCommand({
              action: "redo",
              type: "history",
            }),
          label: "Redo",
        },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        action("copy-merged", "Copy Merged", "CmdOrCtrl+Shift+C"),
        { role: "paste" },
        { role: "pasteAndMatchStyle" },
        { role: "delete" },
        {
          accelerator: "CmdOrCtrl+A",
          click: () =>
            sendEditorCommand({ action: "select-all", type: "edit" }),
          label: "Select All",
        },
        { type: "separator" },
        buildFillMenuItem(appMenuState, sendEditorCommand),
        buildPixelSelectionItem(
          ["edit.transform", "Free Transform", "CmdOrCtrl+T"],
          appMenuState,
          sendEditorCommand
        ),
        { type: "separator" },
        action("swap", "Swap Foreground and Background", "X"),
        action("reset", "Default Colors", "D"),
      ],
    },
    {
      label: "Image",
      submenu: buildImageSubmenu(appMenuState, sendEditorCommand),
    },
    {
      label: "Layer",
      submenu: layers,
    },
    {
      label: "Object",
      submenu: buildObjectSubmenu(appMenuState, sendEditorCommand),
    },
    { label: "Type", submenu: type },
    {
      label: "Select",
      submenu: [
        ...buildSelectSubmenu(appMenuState, sendEditorCommand),
        { type: "separator" },
        action("clear-layers", "Deselect Layers"),
      ],
    },
    { label: "Tools", enabled: editing, submenu: tools },
    { label: "View", submenu: view },
    { label: "Window", submenu: windows },
    {
      label: "Help",
      role: "help",
      submenu: [
        command("commands", "Search Commands…", "CmdOrCtrl+K", editing),
        command("shortcuts", "Keyboard Shortcuts…"),
        { type: "separator" },
        command("diagnostics", "Diagnostics…"),
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
};
