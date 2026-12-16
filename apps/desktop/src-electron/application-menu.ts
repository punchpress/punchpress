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

export const installApplicationMenu = async ({
  appMenuState,
  checkForUpdates,
  clearRecentDocumentsFromMenu,
  openRecentDocumentFromMenu,
  sendDocumentCommand,
  sendEditorCommand,
}: InstallApplicationMenuOptions) => {
  const openRecentSubmenu = await buildOpenRecentSubmenu({
    clearRecentDocumentsFromMenu,
    openRecentDocumentFromMenu,
  });
  const template: MenuItemConstructorOptions[] = [
    {
      label: "PunchPress",
      submenu: [
        { role: "about" },
        { label: "Check for Updates...", click: checkForUpdates },
        { type: "separator" },
        {
          label: "Open Recent",
          submenu: openRecentSubmenu,
        },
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
        {
          click: () => sendDocumentCommand("import-svg"),
          label: "Import SVG...",
        },
        {
          accelerator: "CmdOrCtrl+S",
          click: () => sendDocumentCommand("save"),
          label: "Save",
        },
        {
          accelerator: "CmdOrCtrl+Shift+S",
          click: () => sendDocumentCommand("save-as"),
          label: "Save As...",
        },
        {
          click: () => sendDocumentCommand("save-folder"),
          label: "Save as Folder...",
        },
        {
          accelerator: "CmdOrCtrl+Alt+Shift+S",
          click: () => sendDocumentCommand("export"),
          label: "Export...",
        },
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
      ],
    },
    {
      label: "Select",
      submenu: buildSelectSubmenu(appMenuState, sendEditorCommand),
    },
    {
      label: "Image",
      submenu: buildImageSubmenu(appMenuState, sendEditorCommand),
    },
    {
      label: "Object",
      submenu: buildObjectSubmenu(appMenuState, sendEditorCommand),
    },
    {
      label: "View",
      submenu: [
        {
          accelerator: "CmdOrCtrl+Shift+;",
          checked: appMenuState?.snappingEnabled ?? true,
          click: () =>
            sendEditorCommand({ action: "toggle-snapping", type: "view" }),
          registerAccelerator: false,
          label: "Snap",
          type: "checkbox",
        },
      ],
    },
    {
      label: "Window",
      submenu: [
        { role: "minimize" },
        { role: "zoom" },
        { type: "separator" },
        { role: "front" },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
};
