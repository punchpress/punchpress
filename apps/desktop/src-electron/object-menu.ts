import type {
  DesktopAppMenuState,
  DesktopEditorCommand,
} from "@punchpress/desktop-ipc";
import type { MenuItemConstructorOptions } from "electron";
import {
  buildObjectChoiceSubmenus,
  isSubmenuEnabled,
} from "./object-menu-choices.js";

export const buildObjectSubmenu = (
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

  const {
    compoundOperationSubmenu,
    fillRuleSubmenu,
    strokeCapSubmenu,
    strokeJoinSubmenu,
  } = buildObjectChoiceSubmenus(objectMenuState, sendEditorCommand);

  return [
    {
      accelerator: "Shift+H",
      click: () =>
        sendEditorCommand({ action: "flip-horizontal", type: "selection" }),
      enabled: objectMenuState.canFlip,
      label: "Flip Horizontal",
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
      label: "Layer operations",
      submenu: [
        {
          label: "Merge Down / Merge Layers",
          accelerator: "CmdOrCtrl+E",
          registerAccelerator: false,
          click: () =>
            sendEditorCommand({ action: "merge", type: "selection" }),
        },
        {
          label: "Merge Visible",
          accelerator: "CmdOrCtrl+Shift+E",
          registerAccelerator: false,
          click: () =>
            sendEditorCommand({ action: "merge-visible", type: "selection" }),
        },
        {
          label: "Stamp Visible",
          accelerator: "CmdOrCtrl+Alt+Shift+E",
          registerAccelerator: false,
          click: () =>
            sendEditorCommand({ action: "stamp-visible", type: "selection" }),
        },
        {
          label: "Copy Merged",
          accelerator: "CmdOrCtrl+Shift+C",
          registerAccelerator: false,
          click: () =>
            sendEditorCommand({ action: "copy-merged", type: "selection" }),
        },
        {
          label: "Rasterize",
          click: () =>
            sendEditorCommand({ action: "rasterize", type: "selection" }),
        },
        {
          label: "Lock Transparent Pixels",
          accelerator: "/",
          registerAccelerator: false,
          click: () =>
            sendEditorCommand({ action: "alpha-lock", type: "selection" }),
        },
      ],
    },
    {
      accelerator: "Alt+CmdOrCtrl+G",
      click: () =>
        sendEditorCommand({ action: "toggle-clipping", type: "selection" }),
      enabled: objectMenuState.clippingAction !== null,
      label:
        objectMenuState.clippingAction === "release"
          ? "Release Clipping Mask"
          : "Create Clipping Mask",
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
