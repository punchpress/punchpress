import type { DesktopEditorCommand } from "@punchpress/desktop-ipc";
import {
  type Editor,
  isInputElement,
  shouldIgnoreGlobalShortcutTarget,
} from "@punchpress/engine";
import { useEffect, useEffectEvent } from "react";
import { useContainer } from "@/embed/container-context";
import { isEditorModalBlocking } from "@/embed/use-editor-modal-blocking";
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
    editor.history.undo();
    return true;
  }

  editor.history.redo();
  return true;
};

const handleFieldCommand = (field: Element, command: DesktopEditorCommand) => {
  if (command.type === "history") {
    document.execCommand(command.action);
  } else if (command.type === "edit") {
    if (
      field instanceof HTMLInputElement ||
      field instanceof HTMLTextAreaElement
    ) {
      field.select();
    } else if (field instanceof HTMLElement && field.isContentEditable) {
      window.getSelection()?.selectAllChildren(field);
    }
  }
};

const handleViewCommand = (editor: Editor, command: DesktopEditorCommand) => {
  if (command.type !== "view") {
    return false;
  }

  editor.selection.toggleSnapping();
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
    editor.document.paths.setComposition(
      compoundSelection.nodeId,
      command.value
    );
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
    editor.nodes.deleteSelected();
    return true;
  }

  if (command.action === "flip-horizontal") {
    editor.selection.transform.flip("horizontal");
    return true;
  }

  if (command.action === "flip-vertical") {
    editor.selection.transform.flip("vertical");
    return true;
  }

  if (command.action === "make-compound-path") {
    editor.document.paths.makeCompound();
    return true;
  }

  if (command.action === "merge-curves") {
    mergeCurves();
    return true;
  }

  if (command.action === "separate-curves") {
    editor.document.paths.separateCurves();
    return true;
  }

  if (command.action === "join-curves") {
    editor.document.paths.joinCurves();
    return true;
  }

  if (command.action === "release-compound-path") {
    editor.document.paths.releaseCompound();
    return true;
  }

  if (command.action === "alpha-lock") {
    editor.nodes.toggleAlphaLock();
    return true;
  }
  if (
    command.action === "merge" ||
    command.action === "merge-visible" ||
    command.action === "stamp-visible" ||
    command.action === "copy-merged" ||
    command.action === "rasterize"
  ) {
    void editor.nodes.composite(command.action);
    return true;
  }
  if (command.action === "toggle-clipping") {
    editor.appearance.masks.toggleClipping();
    return true;
  }

  return true;
};

const PRIMARY_STROKE = { index: 0, list: "strokes" } as const;

export const DesktopNativeMenuBridge = ({ isHome }: { isHome: boolean }) => {
  const editor = useEditor();
  const container = useContainer();
  const mergeCurves = useMergeCurves();
  const menuStateJson = useEditorValue((editor, state) =>
    !isHome && window.electron?.appMenu
      ? JSON.stringify(getDesktopAppMenuState(editor, state.selectedNodeIds))
      : null
  );

  const pixelCommandsJson = useEditorSurfaceValue((activeEditor) =>
    !isHome && window.electron?.appMenu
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
      const field = document.activeElement;
      if (field && isInputElement(field)) {
        handleFieldCommand(field, command);
        return;
      }
      if (
        isHome ||
        isEditorModalBlocking(container) ||
        shouldIgnoreGlobalShortcutTarget(
          field,
          command.type === "history" ? "history" : undefined
        )
      )
        return;
      if (command.type === "edit") {
        runSelectCommand(editor, "select.all");
        return;
      }
      if (
        handleHistoryCommand(editor, command) ||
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
        editor.appearance.updateLayer(PRIMARY_STROKE, { cap: command.value });
        return;
      }

      if (command.propertyId === "strokeLineJoin") {
        editor.appearance.updateLayer(PRIMARY_STROKE, { join: command.value });
        return;
      }

      editor.selection.setProperty(command.propertyId, command.value);
    }
  );

  useElectronIpcEvent(window.electron?.editorCommands?.onCommand, (command) => {
    handleEditorCommand(command);
  });

  return null;
};
