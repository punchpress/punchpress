import type { Editor } from "../editor";
import {
  handleBlur as handleEditorBlur,
  handleCanvasShortcutKeyDown as handleEditorCanvasShortcutKeyDown,
  handleEditingShortcutKeyDown as handleEditorEditingShortcutKeyDown,
  handleKeyDown as handleEditorKeyDown,
  handlePenDirectSelectionModifierDown as handleEditorPenDirectSelectionModifierDown,
  handlePenDirectSelectionModifierUp as handleEditorPenDirectSelectionModifierUp,
  handlePenPointTypeToggleModifierDown as handleEditorPenPointTypeToggleModifierDown,
  handlePenPointTypeToggleModifierUp as handleEditorPenPointTypeToggleModifierUp,
  handleSpaceDown as handleEditorSpaceDown,
  handleSpaceUp as handleEditorSpaceUp,
} from "./input/keyboard-shortcuts";
import type { Tool } from "./tool";

export interface EditorToolsInputApi {
  dispatchCanvasPointerDown(
    info: Parameters<Tool["onCanvasPointerDown"]>[0]
  ): unknown;
  dispatchCanvasPointerLeave(_info?: unknown): boolean;
  dispatchCanvasPointerMove(
    info: Parameters<Tool["onCanvasPointerMove"]>[0]
  ): boolean;
  dispatchNodePointerDown(
    info: Parameters<Tool["onNodePointerDown"]>[0]
  ): unknown;
  handleBlur(): void;
  handleCanvasShortcutKeyDown(
    event: Parameters<typeof handleEditorCanvasShortcutKeyDown>[1],
    key: string
  ): boolean;
  handleEditingShortcutKeyDown(
    event: Parameters<typeof handleEditorEditingShortcutKeyDown>[1],
    key: string
  ): boolean;
  handleKeyDown(event: Parameters<typeof handleEditorKeyDown>[1]): void;
  handlePenDirectSelectionModifierDown(
    event: Parameters<typeof handleEditorPenDirectSelectionModifierDown>[1]
  ): void;
  handlePenDirectSelectionModifierUp(
    event: Parameters<typeof handleEditorPenDirectSelectionModifierUp>[1]
  ): void;
  handlePenPointTypeToggleModifierDown(
    event: Parameters<typeof handleEditorPenPointTypeToggleModifierDown>[1]
  ): void;
  handlePenPointTypeToggleModifierUp(
    event: Parameters<typeof handleEditorPenPointTypeToggleModifierUp>[1]
  ): void;
  handleSpaceDown(event: Parameters<typeof handleEditorSpaceDown>[1]): void;
  handleSpaceUp(event: Parameters<typeof handleEditorSpaceUp>[1]): void;
}

export const createEditorToolsInputApi = (
  editor: Editor
): EditorToolsInputApi => ({
  dispatchCanvasPointerDown(info) {
    const { edit } = editor.pixelSelection;
    if (edit.active || edit.hit(info.point) === 9)
      return edit.press(info.point, info.event?.altKey);
    if (editor.pixelSelection.transform.session) {
      return editor.pixelSelection.transform.onPointerDown(info);
    }
    return editor.tools.current.onCanvasPointerDown(info);
  },

  dispatchCanvasPointerLeave() {
    return editor.tools.current.onCanvasPointerLeave();
  },

  dispatchCanvasPointerMove(info) {
    return editor.tools.current.onCanvasPointerMove(info);
  },

  dispatchNodePointerDown(info) {
    if (
      info.point &&
      (editor.pixelSelection.edit.active ||
        editor.pixelSelection.edit.hit(info.point) === 9)
    )
      return editor.pixelSelection.edit.press(info.point, info.event?.altKey);
    if (editor.pixelSelection.transform.session && info.point) {
      return editor.pixelSelection.transform.onPointerDown({
        point: info.point,
      });
    }
    return editor.tools.current.onNodePointerDown(info);
  },

  handleEditingShortcutKeyDown(event, key) {
    return handleEditorEditingShortcutKeyDown(editor, event, key);
  },

  handleCanvasShortcutKeyDown(event, key) {
    return handleEditorCanvasShortcutKeyDown(editor, event, key);
  },

  handleKeyDown(event) {
    handleEditorKeyDown(editor, event);
  },

  handlePenDirectSelectionModifierDown(event) {
    handleEditorPenDirectSelectionModifierDown(editor, event);
  },

  handlePenDirectSelectionModifierUp(event) {
    handleEditorPenDirectSelectionModifierUp(editor, event);
  },

  handlePenPointTypeToggleModifierDown(event) {
    handleEditorPenPointTypeToggleModifierDown(editor, event);
  },

  handlePenPointTypeToggleModifierUp(event) {
    handleEditorPenPointTypeToggleModifierUp(editor, event);
  },

  handleSpaceDown(event) {
    handleEditorSpaceDown(editor, event);
  },

  handleSpaceUp(event) {
    handleEditorSpaceUp(editor, event);
  },

  handleBlur() {
    editor.pixelSelection.paint.setSampling(false);
    handleEditorBlur(editor);
  },
});
