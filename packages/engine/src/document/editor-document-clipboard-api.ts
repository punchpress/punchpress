import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  copySelection as copyEditorSelection,
  pasteClipboardContent as pasteEditorClipboardContent,
  pasteText as pasteEditorText,
} from "./clipboard/clipboard-actions";
import { resetPasteSequence as resetEditorPasteSequence } from "./clipboard/clipboard-placement";

export interface EditorDocumentClipboardApi {
  copy(): {
    nodes: NodeDocument[];
    rootNodeIds: string[];
    type: string;
    version: 1;
  } | null;
  paste(content: Parameters<typeof pasteEditorClipboardContent>[1]): void;
  pasteText(text: string): void;
  resetPasteSequence(): void;
}

export const createEditorDocumentClipboardApi = (
  editor: Editor
): EditorDocumentClipboardApi => ({
  copy() {
    return copyEditorSelection(editor);
  },

  paste(content) {
    pasteEditorClipboardContent(editor, content);
  },

  pasteText(text) {
    pasteEditorText(editor, text);
  },

  resetPasteSequence() {
    resetEditorPasteSequence(editor);
  },
});
