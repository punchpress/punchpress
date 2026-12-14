import type { Editor } from "../editor";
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

export interface EditorDocumentOptionsApi {
  beginScrub(scope?: OptionScope, optionId?: string): OptionScrub;
  getSelection(): OptionGroup[];
  getTool(toolId?: string): OptionGroup | null;
  set(scope: OptionScope, id: string, value: unknown): void;
}

export const createEditorDocumentOptionsApi = (
  editor: Editor
): EditorDocumentOptionsApi => ({
  getTool(toolId) {
    return getEditorToolOptions(editor, toolId);
  },

  getSelection() {
    return getEditorSelectionOptions(editor);
  },

  set(scope, id, value) {
    setEditorOption(editor, scope, id, value);
  },

  beginScrub(scope = "selection", optionId) {
    return beginEditorOptionScrub(editor, scope, optionId);
  },
});
