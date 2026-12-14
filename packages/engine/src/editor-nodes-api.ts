import {
  createEditorNodeActionsApi,
  type EditorNodeActionsApi,
} from "./document/editor-node-actions-api";
import type { Editor } from "./editor";
import {
  createEditorFontsApi,
  type EditorFontsApi,
} from "./nodes/editor-fonts-api";
import {
  createEditorNodePresentationApi,
  type EditorNodePresentationApi,
  type TextFieldLimits,
} from "./nodes/editor-node-presentation-api";
import {
  createEditorNodeTreeApi,
  type EditorNodeTreeApi,
} from "./nodes/editor-node-tree-api";
import {
  createEditorNodeQueriesApi,
  type EditorNodeQueriesApi,
} from "./selection/queries/editor-node-queries-api";

export interface EditorNodesApi
  extends
    EditorNodeTreeApi,
    EditorNodePresentationApi,
    EditorNodeQueriesApi,
    EditorNodeActionsApi {
  readonly fonts: EditorFontsApi;
}

export const createEditorNodesApi = (editor: Editor): EditorNodesApi => {
  const actions = createEditorNodeActionsApi(editor);
  const fonts = createEditorFontsApi(editor);
  const presentation = createEditorNodePresentationApi(editor);
  const queries = createEditorNodeQueriesApi(editor);
  const tree = createEditorNodeTreeApi(editor);

  return Object.defineProperties(
    { fonts },
    {
      ...Object.getOwnPropertyDescriptors(actions),
      ...Object.getOwnPropertyDescriptors(presentation),
      ...Object.getOwnPropertyDescriptors(queries),
      ...Object.getOwnPropertyDescriptors(tree),
    }
  ) as EditorNodesApi;
};

export type {
  EditorFontsApi,
  EditorNodeActionsApi,
  EditorNodePresentationApi,
  EditorNodeQueriesApi,
  EditorNodeTreeApi,
  TextFieldLimits,
};
