import type {
  DesktopAppMenuState,
  DesktopEditorMenuState,
  DesktopEditorCommand,
} from "@punchpress/desktop-ipc";
import type { MenuItemConstructorOptions as Item } from "electron";

type WorkspaceCommand = Extract<
  DesktopEditorCommand,
  { type: "workspace" }
>["action"];
const separator: Item = { type: "separator" };

export const studioMenus = (
  state: DesktopAppMenuState | null,
  send: (command: DesktopEditorCommand) => void
) => {
  const workspace = state?.workspace;
  const editing = !!state?.editor;
  const dispatch =
    (command: DesktopEditorCommand, checked?: boolean): Item["click"] =>
    (item) => {
      if (item && checked !== undefined) item.checked = checked;
      send(command);
    };
  const action = (
    key: keyof DesktopEditorMenuState["actions"],
    label: string,
    accelerator?: string
  ): Item => {
    const item = state?.editor?.actions?.[key];
    return {
      label: item?.label ?? label,
      accelerator,
      registerAccelerator: false,
      enabled: editing && !!item?.enabled,
      ...(item?.checked === undefined
        ? {}
        : { type: "checkbox", checked: item.checked }),
      click: dispatch({ type: "action", action: key }, item?.checked),
    };
  };
  const choice = (
    key: keyof DesktopEditorMenuState["choices"],
    label: string
  ): Item => {
    const items = state?.editor?.choices?.[key] ?? [];
    return {
      label,
      enabled: items.length > 0,
      submenu: items.map(({ label, value, checked }): Item => ({
        label,
        checked,
        type: "checkbox",
        click: dispatch({ type: "choice", key, value }, checked),
      })),
    };
  };
  const command = (
    key: WorkspaceCommand,
    label: string,
    accelerator?: string,
    enabled = true
  ): Item => ({
    label,
    accelerator,
    enabled,
    click: () => send({ type: "workspace", action: key }),
    registerAccelerator: false,
  });
  const panel = (
    key: "layers" | "inspector" | "navigator",
    label: string
  ): Item => ({
    label,
    type: "checkbox",
    checked: workspace?.[key] ?? false,
    enabled: editing,
    click: dispatch({ type: "panel", action: key }, workspace?.[key]),
  });
  const tabs = workspace?.tabs ?? [];
  const cycle = tabs.some(
    (tab) => !tab.active && tab.id !== "home" && tab.id !== "scratchpad"
  );
  const tools: Item[] = [];
  for (const group of workspace?.tools ?? []) {
    if (tools.length) tools.push(separator);
    for (const tool of group)
      tools.push({
        label: tool.label,
        type: "checkbox",
        checked: editing && tool.isActive,
        enabled: editing,
        accelerator:
          tool.key === "lasso-magnetic"
            ? undefined
            : tool.shortcut.replace("⇧", "Shift+"),
        registerAccelerator: false,
        click: dispatch({ type: "tool", id: tool.key }, tool.isActive),
      });
  }
  const view: Item[] = [
    {
      label: "Zoom",
      enabled: editing,
      submenu: [
        action("in", "Zoom In", "="),
        action("out", "Zoom Out", "-"),
        separator,
        action("actual", "Actual Size (100%)", "Shift+0"),
        action("all", "Fit All", "Shift+1"),
        action("selection", "Zoom to Selection", "Shift+2"),
        action("frame", "Fit Active Frame", "Shift+3"),
      ],
    },
    separator,
    {
      accelerator: "CmdOrCtrl+Shift+;",
      checked: state?.editor?.snappingEnabled ?? true,
      enabled: editing,
      click: dispatch(
        { action: "toggle-snapping", type: "view" },
        state?.editor?.snappingEnabled
      ),
      registerAccelerator: false,
      label: "Snap",
      type: "checkbox",
    },
    action("resolved", "Show Resolved Comments"),
    separator,
    { role: "togglefullscreen" },
  ];
  const windows: Item[] = [
    { role: "minimize" },
    { role: "zoom" },
    { role: "front" },
    separator,
    panel("layers", "Layers"),
    panel("inspector", "Properties"),
    panel("navigator", "Navigator"),
    ...(workspace?.assets
      ? [command("assets", "Assets…", undefined, editing)]
      : []),
    separator,
    command("previous", "Previous Document", "CmdOrCtrl+Shift+[", cycle),
    command("next", "Next Document", "CmdOrCtrl+Shift+]", cycle),
    ...(tabs.length ? [separator] : []),
    ...tabs.map((tab): Item => ({
      label: tab.title.replaceAll("&", "&&"),
      type: "checkbox",
      checked: tab.active,
      click: dispatch({ type: "tab", id: tab.id }, tab.active),
    })),
  ];
  const destinations: Item[] = (workspace?.targets ?? []).map((target) => ({
    label: target.label.replaceAll("&", "&&"),
    click: () => send({ type: "send-to", id: target.id }),
  }));
  if (destinations.length) destinations.push(separator);
  destinations.push(command("destinations", "Manage Destinations…"));
  const type: Item[] = [
    action("edit-text", "Edit Text"),
    separator,
    choice("size", "Font Size"),
    action("reset-tracking", "Reset Tracking"),
    separator,
    choice("warp", "Warp Text"),
  ];
  const layers = layerMenu(state?.editor ?? null, send, action, choice);
  return {
    action,
    command,
    editing,
    view,
    windows,
    tools,
    destinations,
    type,
    layers,
  };
};

const layerMenu = (
  state: DesktopEditorMenuState | null,
  send: (command: DesktopEditorCommand) => void,
  action: (
    key: keyof DesktopEditorMenuState["actions"],
    label: string,
    accelerator?: string
  ) => Item,
  choice: (key: keyof DesktopEditorMenuState["choices"], label: string) => Item
): Item[] => {
  const group = (label: string, submenu: Item[]): Item => ({
    label,
    submenu,
    enabled: submenu.some((item) => item.enabled),
  });
  return [
    action("new-layer", "New Layer", "CmdOrCtrl+Shift+N"),
    action("artboard", "New Artboard"),
    action("duplicate", "Duplicate Layer", "CmdOrCtrl+J"),
    action("via-cut", "Layer via Cut", "CmdOrCtrl+Shift+J"),
    {
      label: "Delete Layers",
      enabled: !!state?.canDelete,
      click: () => send({ type: "selection", action: "delete-selected" }),
    },
    separator,
    action("group", "Group Layers", "CmdOrCtrl+G"),
    action("ungroup", "Ungroup Layers", "CmdOrCtrl+Shift+G"),
    group("Arrange", [
      action("front", "Bring to Front", "]"),
      action("back", "Send to Back", "["),
    ]),
    choice("color", "Color Label"),
    choice("blend", "Blend Mode"),
    action("visibility", "Hide Layers"),
    action("lock", "Lock Layers"),
    action("alpha-lock", "Lock Transparent Pixels", "/"),
    separator,
    group("Layer Mask", [
      action("mask-reveal", "Reveal All"),
      action("mask-hide", "Hide All"),
      action("mask-selection", "Reveal Selection"),
      action("mask-transparency", "From Transparency"),
      separator,
      action("mask-enable", "Enable Mask"),
      action("mask-link", "Link Mask"),
      action("mask-invert", "Invert Mask"),
      action("mask-apply", "Apply Mask"),
      action("mask-delete", "Delete Mask"),
    ]),
    group("Vector Mask", [
      action("vector-reveal", "Reveal All"),
      action("vector-hide", "Hide All"),
      action("vector-path", "Current Path"),
      separator,
      action("vector-delete", "Delete Vector Mask"),
    ]),
    {
      accelerator: "Alt+CmdOrCtrl+G",
      click: () => send({ action: "toggle-clipping", type: "selection" }),
      enabled: !!state?.clippingAction,
      label:
        state?.clippingAction === "release"
          ? "Release Clipping Mask"
          : "Create Clipping Mask",
      registerAccelerator: false,
    },
    separator,
    action("rasterize", "Rasterize"),
    action("merge", "Merge Down", "CmdOrCtrl+E"),
    action("merge-visible", "Merge Visible", "CmdOrCtrl+Shift+E"),
    action("stamp-visible", "Stamp Visible", "CmdOrCtrl+Alt+Shift+E"),
  ];
};
