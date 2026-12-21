import type {
  DesktopAppMenuState,
  DesktopEditorCommand,
} from "@punchpress/desktop-ipc";
import { useEffect } from "react";
import { canUseAssetSearch } from "@/components/command-menu/command-groups";
import { useStudioPanels } from "@/components/layouts/studio/studio-panels";
import { useToolItems } from "@/components/layouts/studio/use-tool-items";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorSurfaceValue } from "@/editor-react/use-editor-surface-value";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useEditorViewportValue } from "@/editor-react/use-editor-viewport-value";
import { useWorkspace } from "@/workspace/use-workspace";
import { HOME_TAB_ID } from "@/workspace/workspace-tab-helpers";
import { getExportTargetFrameIds } from "../export-targets";
import { useExportTargets } from "../use-export-targets";
import { useRunExportTarget } from "../use-run-export-target";
import {
  getDesktopAppMenuState,
  getPixelSelectionCommandState,
} from "./desktop-native-menu-state";
import { getEditorActions } from "./editor-actions";
import { getEditorChoices } from "./editor-choices";

export const useNativeWorkspace = () => {
  const editor = useEditor();
  const { isHome, tabs, focusTab, roomEditor } = useWorkspace();
  const panels = useStudioPanels();
  const { tools, shapes, marquees, lassos } = useToolItems();
  const groups = [
    tools("pointer", "node", "hand"),
    [...marquees, ...lassos, ...tools("quickSelection", "magicWand")],
    [...tools("pen", "text"), ...shapes],
    tools("brush", "eraser", "bucket"),
    tools("comment"),
  ];
  const { targets } = useExportTargets();
  const send = useRunExportTarget();
  const frames = useEditorValue((e) =>
    targets.length && !isHome
      ? getExportTargetFrameIds(e, undefined, { allowSingleFallback: true })
      : []
  );
  const documents = [
    { id: HOME_TAB_ID, title: "Home", active: isHome },
    ...tabs
      .filter((tab) => tab.kind !== "scratchpad" || !roomEditor)
      .map((tab) => ({
        id: tab.id,
        title: tab.kind === "scratchpad" ? "Scratchpad" : tab.title,
        active: !isHome && tab.isActive,
      })),
  ];
  const workspace: DesktopAppMenuState["workspace"] = {
    tabs: documents,
    closable: !isHome && tabs.some((tab) => tab.isActive && tab.isClosable),
    layers: !!panels?.layers,
    inspector: !!panels?.inspector,
    navigator: !!panels?.navigator,
    assets: canUseAssetSearch(),
    tools: groups.map((group) =>
      group.map(({ key, label, shortcut, isActive }) => ({
        key,
        label,
        shortcut,
        isActive,
      }))
    ),
    targets: frames.length
      ? targets.map(({ id, name }) => ({ id, label: name }))
      : [],
  };
  const enabled = !!window.electron?.appMenu && !isHome;
  const pixels = useEditorSurfaceValue((e) =>
    enabled ? JSON.stringify(getPixelSelectionCommandState(e)) : null
  );
  useEditorValue((e, state) =>
    enabled
      ? [
          state.nodes,
          e.selection.snappingEnabled,
          state.fontRevision,
          state.selectedNodeIds,
          e.nodes.activeLayerId,
          state.comments.showResolved,
          e.tools.textEditing.nodeId,
          e.raster.cropSession,
          e.pixelSelection.isModal,
          e.pixelSelection.current,
          e.pixelSelection.isQuickMask,
        ]
      : []
  );
  useEditorViewportValue((e) => enabled && e.viewport.canNavigate("in"));
  useEditorViewportValue((e) => enabled && e.viewport.canNavigate("out"));
  const snapshot = window.electron?.appMenu
    ? JSON.stringify({
        editor: pixels
          ? {
              ...getDesktopAppMenuState(editor, editor.selection.ids),
              pixelSelectionCommands: JSON.parse(pixels),
              actions: getEditorActions(editor),
              choices: getEditorChoices(editor),
            }
          : null,
        workspace,
      } satisfies DesktopAppMenuState)
    : null;
  useEffect(() => {
    if (snapshot) window.electron?.appMenu?.updateState(JSON.parse(snapshot));
  }, [snapshot]);

  return (command: DesktopEditorCommand) => {
    if (command.type === "tab") {
      if (documents.some((tab) => tab.id === command.id)) focusTab(command.id);
      return true;
    }
    if (isHome) return false;
    if (command.type === "panel") {
      if (command.action === "layers") panels?.toggleLayers();
      if (command.action === "inspector") panels?.toggleInspector();
      if (command.action === "navigator") panels?.toggleNavigator();
      return true;
    }
    if (command.type === "choice") {
      getEditorChoices(editor)
        [command.key].find((choice) => choice.value === command.value)
        ?.run();
      return true;
    }
    if (command.type === "action") {
      const action = getEditorActions(editor)[command.action];
      if (action?.enabled) void action.run();
      return true;
    }
    if (command.type === "tool") {
      groups
        .flat()
        .find((tool) => tool.key === command.id)
        ?.activate();
      return true;
    }
    if (command.type === "send-to") {
      const target = targets.find((item) => item.id === command.id);
      if (target && frames.length) send(target, frames);
      return true;
    }
    return false;
  };
};
