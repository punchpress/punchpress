import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  copySelection as copyEditorSelection,
  pasteClipboardContent as pasteEditorClipboardContent,
  pasteText as pasteEditorText,
} from "./clipboard/clipboard-actions";
import { resetPasteSequence as resetEditorPasteSequence } from "./clipboard/clipboard-placement";
import type {
  OptionGroup,
  OptionScope,
  OptionScrub,
} from "./options/option-types";
import { getSelectionOptions as getEditorSelectionOptions } from "./options/selection-options";
import {
  beginOptionScrub as beginEditorOptionScrub,
  setOption as setEditorOption,
} from "./options/set-option";
import { getToolOptions as getEditorToolOptions } from "./options/tool-options";

export interface EditorOptionsClipboardSlice {
  beginOptionScrub(scope?: OptionScope, optionId?: string): OptionScrub;
  copySelection(): {
    nodes: NodeDocument[];
    rootNodeIds: string[];
    type: string;
    version: 1;
  } | null;
  getSelectionOptions(): OptionGroup[];
  getToolOptions(toolId?: string): OptionGroup | null;
  pasteClipboardContent(
    content: Parameters<typeof pasteEditorClipboardContent>[1]
  ): void;
  pasteText(text: string): void;
  resetPasteSequence(): void;
  setOption(scope: OptionScope, id: string, value: unknown): void;
}

export const editorOptionsClipboardSlice: EditorOptionsClipboardSlice &
  ThisType<Editor> = {
  getToolOptions(toolId) {
    return getEditorToolOptions(this, toolId);
  },

  getSelectionOptions() {
    return getEditorSelectionOptions(this);
  },

  setOption(scope, id, value) {
    setEditorOption(this, scope, id, value);
  },

  beginOptionScrub(scope = "selection", optionId) {
    return beginEditorOptionScrub(this, scope, optionId);
  },

  copySelection() {
    return copyEditorSelection(this);
  },

  pasteClipboardContent(content) {
    pasteEditorClipboardContent(this, content);
  },

  pasteText(text) {
    pasteEditorText(this, text);
  },

  resetPasteSequence() {
    resetEditorPasteSequence(this);
  },
};
