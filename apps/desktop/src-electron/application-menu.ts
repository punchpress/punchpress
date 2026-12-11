import path from "node:path";
import { Menu, type MenuItemConstructorOptions } from "electron";
import type {
  DesktopAppMenuState,
  DesktopEditorCommand,
  DesktopMenuChoiceState,
  DesktopVectorCompoundOperation,
  DesktopVectorFillRule,
  DesktopVectorStrokeLineCap,
  DesktopVectorStrokeLineJoin,
} from "./app-menu-types.js";
import {
  buildFillMenuItem,
  buildImageSubmenu,
  buildSelectSubmenu,
} from "./pixel-selection-menus.js";
import { getRecentDocuments } from "./recent-documents.js";

interface InstallApplicationMenuOptions {
  appMenuState: DesktopAppMenuState | null;
  checkForUpdates: () => void;
  clearRecentDocumentsFromMenu: () => Promise<void>;
  openRecentDocumentFromMenu: (filePath: string) => Promise<void>;
  sendDocumentCommand: (
    command:
      | "export"
      | "import-svg"
      | "new"
      | "open"
      | "open-folder"
      | "save"
      | "save-as"
      | "save-folder"
  ) => void;
  sendEditorCommand: (command: DesktopEditorCommand) => void;
}

const buildOpenRecentSubmenu = async ({
  clearRecentDocumentsFromMenu,
  openRecentDocumentFromMenu,
}: Pick<
  InstallApplicationMenuOptions,
  "clearRecentDocumentsFromMenu" | "openRecentDocumentFromMenu"
>): Promise<MenuItemConstructorOptions[]> => {
  const recentDocuments = await getRecentDocuments();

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
        { role: "showAll" },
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
          accelerator: "CmdOrCtrl+E",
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
        // The renderer selects a focused field's text, else Select > All.
        {
          accelerator: "CmdOrCtrl+A",
          click: () =>
            sendEditorCommand({ action: "select-all", type: "edit" }),
          label: "Select All",
        },
        { type: "separator" },
        buildFillMenuItem(appMenuState, sendEditorCommand),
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
          // The editor owns the shortcut so it also works in the browser.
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
        { role: "bringAllToFront" },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
};

const buildObjectSubmenu = (
  appMenuState: DesktopAppMenuState | null,
  sendEditorCommand: (command: DesktopEditorCommand) => void
): MenuItemConstructorOptions[] => {
  const objectMenuState = appMenuState ?? {
    canDelete: false,
    canFlip: false,
    canJoinCurves: false,
    compoundOperation: null,
    canMakeCompoundPath: false,
    canMergeCurves: false,
    canReleaseCompoundPath: false,
    canSeparateCurves: false,
    clippingAction: null,
    selectedNodeType: null,
    selectionKind: "none" as const,
    snappingEnabled: true,
    vectorStyle: null,
  };

  const fillRuleSubmenu = buildChoiceSubmenu(
    objectMenuState.vectorStyle?.fillRule,
    [
      {
        command: {
          propertyId: "fillRule",
          type: "selection-property",
          value: "nonzero",
        },
        label: "Use Non-Zero Winding Fill Rule",
        value: "nonzero",
      },
      {
        command: {
          propertyId: "fillRule",
          type: "selection-property",
          value: "evenodd",
        },
        label: "Use Even-Odd Fill Rule",
        value: "evenodd",
      },
    ],
    sendEditorCommand
  );
  const strokeCapSubmenu = buildChoiceSubmenu(
    objectMenuState.vectorStyle?.strokeLineCap,
    [
      {
        command: {
          propertyId: "strokeLineCap",
          type: "selection-property",
          value: "butt",
        },
        label: "Butt Cap",
        value: "butt",
      },
      {
        command: {
          propertyId: "strokeLineCap",
          type: "selection-property",
          value: "round",
        },
        label: "Round Cap",
        value: "round",
      },
      {
        command: {
          propertyId: "strokeLineCap",
          type: "selection-property",
          value: "square",
        },
        label: "Projecting Cap",
        value: "square",
      },
    ],
    sendEditorCommand
  );
  const strokeJoinSubmenu = buildChoiceSubmenu(
    objectMenuState.vectorStyle?.strokeLineJoin,
    [
      {
        command: {
          propertyId: "strokeLineJoin",
          type: "selection-property",
          value: "miter",
        },
        label: "Miter Join",
        value: "miter",
      },
      {
        command: {
          propertyId: "strokeLineJoin",
          type: "selection-property",
          value: "round",
        },
        label: "Round Join",
        value: "round",
      },
      {
        command: {
          propertyId: "strokeLineJoin",
          type: "selection-property",
          value: "bevel",
        },
        label: "Bevel Join",
        value: "bevel",
      },
    ],
    sendEditorCommand
  );
  const compoundOperationSubmenu = buildChoiceSubmenu(
    objectMenuState.compoundOperation,
    [
      {
        command: {
          type: "vector-compound-operation",
          value: "unite",
        },
        label: "Unite",
        value: "unite",
      },
      {
        command: {
          type: "vector-compound-operation",
          value: "subtract",
        },
        label: "Subtract",
        value: "subtract",
      },
      {
        command: {
          type: "vector-compound-operation",
          value: "intersect",
        },
        label: "Intersect",
        value: "intersect",
      },
      {
        command: {
          type: "vector-compound-operation",
          value: "exclude",
        },
        label: "Exclude",
        value: "exclude",
      },
    ],
    sendEditorCommand
  );

  return [
    {
      accelerator: "Shift+H",
      click: () =>
        sendEditorCommand({ action: "flip-horizontal", type: "selection" }),
      enabled: objectMenuState.canFlip,
      label: "Flip Horizontal",
      // Unmodified keys stay with the editor so typing text is unaffected.
      registerAccelerator: false,
    },
    {
      accelerator: "Shift+V",
      click: () =>
        sendEditorCommand({ action: "flip-vertical", type: "selection" }),
      enabled: objectMenuState.canFlip,
      label: "Flip Vertical",
      registerAccelerator: false,
    },
    { type: "separator" },
    {
      accelerator: "Alt+CmdOrCtrl+G",
      click: () =>
        sendEditorCommand({ action: "toggle-clipping", type: "selection" }),
      enabled: objectMenuState.clippingAction !== null,
      label:
        objectMenuState.clippingAction === "release"
          ? "Release Clipping Mask"
          : "Create Clipping Mask",
      // The editor owns the shortcut so its text-editing and crop guards apply.
      registerAccelerator: false,
    },
    { type: "separator" },
    {
      click: () =>
        sendEditorCommand({
          action: "merge-curves",
          type: "selection",
        }),
      enabled: objectMenuState.canMergeCurves,
      label: "Merge Curves",
    },
    {
      click: () =>
        sendEditorCommand({
          action: "separate-curves",
          type: "selection",
        }),
      enabled: objectMenuState.canSeparateCurves,
      label: "Separate Curves",
    },
    {
      click: () =>
        sendEditorCommand({
          action: "join-curves",
          type: "selection",
        }),
      enabled: objectMenuState.canJoinCurves,
      label: "Join Curves",
    },
    { type: "separator" },
    {
      click: () =>
        sendEditorCommand({
          action: "make-compound-path",
          type: "selection",
        }),
      enabled: objectMenuState.canMakeCompoundPath,
      label: "Make Compound Path",
    },
    {
      click: () =>
        sendEditorCommand({
          action: "release-compound-path",
          type: "selection",
        }),
      enabled: objectMenuState.canReleaseCompoundPath,
      label: "Release Compound Path",
    },
    {
      enabled: isSubmenuEnabled(compoundOperationSubmenu),
      label: "Compound Operation",
      submenu: compoundOperationSubmenu,
    },
    { type: "separator" },
    {
      enabled: isSubmenuEnabled(fillRuleSubmenu),
      label: "Fill Rule",
      submenu: fillRuleSubmenu,
    },
    {
      enabled: isSubmenuEnabled(strokeCapSubmenu),
      label: "Stroke Cap",
      submenu: strokeCapSubmenu,
    },
    {
      enabled: isSubmenuEnabled(strokeJoinSubmenu),
      label: "Stroke Join",
      submenu: strokeJoinSubmenu,
    },
    { type: "separator" },
    {
      click: () =>
        sendEditorCommand({
          action: "delete-selected",
          type: "selection",
        }),
      enabled: objectMenuState.canDelete,
      label: "Delete",
    },
  ];
};

const buildChoiceSubmenu = <
  Value extends
    | DesktopVectorCompoundOperation
    | DesktopVectorFillRule
    | DesktopVectorStrokeLineCap
    | DesktopVectorStrokeLineJoin,
>(
  state: DesktopMenuChoiceState<Value> | null | undefined,
  options: {
    command: DesktopEditorCommand;
    label: string;
    value: Value;
  }[],
  sendEditorCommand: (command: DesktopEditorCommand) => void
): MenuItemConstructorOptions[] => {
  if (!state) {
    return [
      {
        enabled: false,
        label: "Unavailable",
      },
    ];
  }

  return options.map((option) => ({
    checked: !state.isMixed && state.value === option.value,
    click: () => sendEditorCommand(option.command),
    enabled: state.enabled,
    label: option.label,
    type: "radio",
  }));
};

const isSubmenuEnabled = (submenu: MenuItemConstructorOptions[]) => {
  return submenu.some((item) => item.enabled !== false);
};
