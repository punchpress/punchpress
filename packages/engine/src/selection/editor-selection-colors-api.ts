import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { EditorSelectionColorPreviewState } from "../editor-types";
import {
  beginSelectionColorChange as beginEditorSelectionColorChange,
  cancelSelectionColorChange as cancelEditorSelectionColorChange,
  commitSelectionColorChange as commitEditorSelectionColorChange,
  getSelectionColorPreviewForNode as getEditorSelectionColorPreviewForNode,
  getSelectionColorPreviewNode as getEditorSelectionColorPreviewNode,
  getSelectionColorPreviewValue as getEditorSelectionColorPreviewValue,
  isSelectionColorPreviewAffectingNode as isEditorSelectionColorPreviewAffectingNode,
  type SelectionColorChangeSession,
  type SelectionColorItem,
  updateSelectionColorChange as updateEditorSelectionColorChange,
} from "./inspection/selection-colors";
import { getSelectionColorList as getEditorSelectionColorList } from "./inspection/selection-inspection";
import { setSelectionColor as setEditorSelectionColor } from "./inspection/selection-properties";

export interface EditorSelectionColorsApi {
  beginChange(
    selectionColorId: string,
    nodeIds?: readonly string[]
  ): SelectionColorChangeSession | null;
  cancelChange(): void;
  commitChange(
    session: SelectionColorChangeSession | null | undefined,
    value: string
  ): boolean;
  getPaintNode(nodeId: string): NodeDocument | null;
  getPreviewForNode(
    nodeId: string
  ): { baseValue: string; value: string } | null;
  getPreviewValue(
    nodeId: string,
    propertyId: string,
    currentValue: string | null | undefined
  ): string;
  isPreviewAffectingNode(nodeId: string): boolean;
  list(nodeIds?: readonly string[]): SelectionColorItem[];
  readonly preview: EditorSelectionColorPreviewState | null;
  set(
    selectionColorId: string,
    value: string,
    nodeIds?: readonly string[]
  ): boolean;
  updateChange(
    session: SelectionColorChangeSession | null | undefined,
    value: string
  ): boolean;
}

export const createEditorSelectionColorsApi = (
  editor: Editor
): EditorSelectionColorsApi => ({
  get preview() {
    return editor.selectionColorPreviewState;
  },

  list(nodeIds) {
    return getEditorSelectionColorList(editor, nodeIds ?? editor.selection.ids);
  },

  set(selectionColorId, value, nodeIds) {
    return setEditorSelectionColor(
      editor,
      selectionColorId,
      value,
      nodeIds ?? editor.selection.ids
    );
  },

  beginChange(selectionColorId, nodeIds) {
    return beginEditorSelectionColorChange(
      editor,
      selectionColorId,
      nodeIds ?? editor.selection.ids
    );
  },

  updateChange(session, value) {
    return updateEditorSelectionColorChange(editor, session, value);
  },

  commitChange(session, value) {
    editor.selectionColorPreviewState = null;
    editor.selection.preview.notifyInteractionChanged();

    return commitEditorSelectionColorChange(editor, session, value);
  },

  cancelChange() {
    cancelEditorSelectionColorChange(editor);
  },

  getPreviewValue(nodeId, propertyId, currentValue) {
    return getEditorSelectionColorPreviewValue(
      editor,
      nodeId,
      propertyId,
      currentValue ?? ""
    );
  },

  isPreviewAffectingNode(nodeId) {
    return isEditorSelectionColorPreviewAffectingNode(editor, nodeId);
  },

  getPreviewForNode(nodeId) {
    return getEditorSelectionColorPreviewForNode(editor, nodeId);
  },

  getPaintNode(nodeId) {
    return getEditorSelectionColorPreviewNode(editor, editor.nodes.get(nodeId));
  },
});
