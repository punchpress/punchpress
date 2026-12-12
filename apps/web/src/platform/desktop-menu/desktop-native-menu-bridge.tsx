import type { DesktopEditorCommand } from "@punchpress/desktop-ipc";
import {
  type Editor,
  isInputElement,
  shouldIgnoreGlobalShortcutTarget,
} from "@punchpress/engine";
import { useEffect, useEffectEvent } from "react";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";
import { useMergeCurves } from "../../components/editor/merge-curves-confirmation";
import { runSelectCommand } from "../../components/pixel-selection/select-commands";
import { useEditor } from "../../editor-react/use-editor";
import { useEditorSurfaceValue } from "../../editor-react/use-editor-surface-value";
import { useEditorValue } from "../../editor-react/use-editor-value";
import { getDesktopCompoundVectorSelection } from "./desktop-native-menu-compound";
import {
  getDesktopAppMenuState,
  getPixelSelectionCommandState,
} from "./desktop-native-menu-state";

const handleHistoryCommand = (
  editor: Editor,
  command: DesktopEditorCommand
) => {
  if (command.type !== "history") {
    return false;
  }

  if (command.action === "undo") {
    editor.undo();
    return true;
  }

  editor.redo();
  return true;
};

// Edit > Select All: a focused text field selects its own text; an open
// dialog or menu keeps the canvas selection as it is.
const handleEditCommand = (editor: Editor, command: DesktopEditorCommand) => {
  if (command.type !== "edit") {
    return false;
  }

  const field = document.activeElement;

  if (
    field instanceof HTMLInputElement ||
    field instanceof HTMLTextAreaElement
  ) {
    field.select();
  } else if (isInputElement(field)) {
    window.getSelection()?.selectAllChildren(field as HTMLElement);
  } else if (!shouldIgnoreGlobalShortcutTarget(field)) {
    runSelectCommand(editor, "select.all");
  }

  return true;
};

const handleViewCommand = (editor: Editor, command: DesktopEditorCommand) => {
  if (command.type !== "view") {
    return false;
  }

  editor.toggleSnapping();
  return true;
};

const handlePixelSelectionCommand = (
  editor: Editor,
  command: DesktopEditorCommand
) => {
  if (command.type !== "pixel-selection") {
    return false;
  }

  runSelectCommand(editor, command.command);
  return true;
};

const handleCompoundOperationCommand = (
  editor: Editor,
  command: DesktopEditorCommand
) => {
  if (command.type !== "vector-compound-operation") {
    return false;
  }

  const compoundSelection = getDesktopCompoundVectorSelection(editor);

  if (compoundSelection) {
    editor.setVectorPathComposition(compoundSelection.nodeId, command.value);
  }

  return true;
};

const handleSelectionCommand = (
  editor: Editor,
  mergeCurves: () => void,
  command: DesktopEditorCommand
) => {
  if (command.type !== "selection") {
    return false;
  }

  if (command.action === "delete-selected") {
    editor.deleteSelected();
    return true;
  }

  if (command.action === "flip-horizontal") {
    editor.flip("horizontal");
    return true;
  }

  if (command.action === "flip-vertical") {
    editor.flip("vertical");
    return true;
  }

  if (command.action === "make-compound-path") {
    editor.makeCompoundPath();
    return true;
  }

  if (command.action === "merge-curves") {
    mergeCurves();
    return true;
  }

  if (command.action === "separate-curves") {
    editor.separateCurves();
    return true;
  }

  if (command.action === "join-curves") {
    editor.joinCurves();
    return true;
  }

  if (command.action === "release-compound-path") {
    editor.releaseCompoundPath();
    return true;
  }

  if (command.action === "toggle-clipping") {
    editor.toggleClipping();
    return true;
  }

  return true;
};

const PRIMARY_STROKE = { index: 0, list: "strokes" } as const;

export const DesktopNativeMenuBridge = () => {
  const editor = useEditor();
  const mergeCurves = useMergeCurves();
  // A serialized snapshot only changes when the menu state does, so document
  // edits do not re-render the bridge or send IPC every frame. Browsers have
  // no native menu to update.
  const menuStateJson = useEditorValue((editor, state) =>
    window.electron?.appMenu
      ? JSON.stringify(getDesktopAppMenuState(editor, state.selectedNodeIds))
      : null
  );

  // Pixel Selection state also changes on the interaction preview channel.
  const pixelCommandsJson = useEditorSurfaceValue((activeEditor) =>
    window.electron?.appMenu
      ? JSON.stringify(getPixelSelectionCommandState(activeEditor))
      : null
  );

  useEffect(() => {
    if (menuStateJson && pixelCommandsJson) {
      window.electron?.appMenu?.updateState({
        ...JSON.parse(menuStateJson),
        pixelSelectionCommands: JSON.parse(pixelCommandsJson),
      });
    }
  }, [menuStateJson, pixelCommandsJson]);

  const handleEditorCommand = useEffectEvent(
    (command: DesktopEditorCommand) => {
      if (
        handleHistoryCommand(editor, command) ||
        handleEditCommand(editor, command) ||
        handleViewCommand(editor, command) ||
        handlePixelSelectionCommand(editor, command) ||
        handleCompoundOperationCommand(editor, command) ||
        handleSelectionCommand(editor, mergeCurves, command)
      ) {
        return;
      }

      if (command.type !== "selection-property") {
        return;
      }

      if (command.propertyId === "strokeLineCap") {
        editor.updateAppearanceLayer(PRIMARY_STROKE, { cap: command.value });
        return;
      }

      if (command.propertyId === "strokeLineJoin") {
        editor.updateAppearanceLayer(PRIMARY_STROKE, { join: command.value });
        return;
      }

      editor.setSelectionProperty(command.propertyId, command.value);
    }
  );

  useElectronIpcEvent(window.electron?.editorCommands?.onCommand, (command) => {
    handleEditorCommand(command);
  });

  return null;
};
