import {
  type EditorAppearancePresentationSlice,
  editorAppearancePresentationSlice,
} from "./appearance/editor-appearance-presentation-slice";
import {
  type EditorAppearanceSlice,
  editorAppearanceSlice,
} from "./appearance/editor-appearance-slice";
import {
  type EditorMaskSlice,
  editorMaskSlice,
} from "./appearance/editor-mask-slice";
import {
  createEditorCollaborationApi,
  type EditorCollaborationApi,
} from "./collaboration/editor-collaboration-api";
import { getEditorDebugDump } from "./debug-dump";
import {
  type EditorDocumentSlice,
  editorDocumentSlice,
} from "./document/editor-document-slice";
import {
  type EditorNodesSlice,
  editorNodesSlice,
} from "./document/editor-nodes-slice";
import {
  type EditorOptionsClipboardSlice,
  editorOptionsClipboardSlice,
} from "./document/editor-options-clipboard-slice";
import {
  type EditorPathCommandsSlice,
  editorPathCommandsSlice,
} from "./document/editor-path-commands-slice";
import {
  type EditorPathCornersSlice,
  editorPathCornersSlice,
} from "./document/editor-path-corners-slice";
import {
  type EditorPathPointsSlice,
  editorPathPointsSlice,
} from "./document/editor-path-points-slice";
import {
  createDefaultExternalContentHandlers,
  type ExternalContent,
  type ExternalContentHandler,
  type ExternalContentType,
} from "./document/external-content/external-content";
import { blurEditor, focusEditor } from "./document/lifecycle/editor-focus";
import {
  disposeEditor,
  mountEditor,
} from "./document/lifecycle/editor-lifecycle";
import { commitOpenOptionScrub } from "./document/options/set-option";
import { initializeEditorInstance } from "./editor-init";
import type { EditorFields, EditorOptions } from "./editor-types";
import {
  createEditorHistoryApi,
  type EditorHistoryApi,
} from "./history/editor-history-api";
import type { HistoryMode } from "./history/history-manager";
import {
  type EditorFontsSlice,
  editorFontsSlice,
} from "./nodes/editor-fonts-slice";
import {
  type EditorNodePresentationSlice,
  editorNodePresentationSlice,
} from "./nodes/editor-node-presentation-slice";
import {
  type EditorNodeTreeSlice,
  editorNodeTreeSlice,
} from "./nodes/editor-node-tree-slice";
import {
  type EditorRasterSlice,
  editorRasterSlice,
} from "./raster/editor-raster-slice";
import {
  type EditorInspectionSlice,
  editorInspectionSlice,
} from "./selection/editor-inspection-slice";
import {
  type EditorPreviewSlice,
  editorPreviewSlice,
} from "./selection/editor-preview-slice";
import {
  type EditorSelectionSlice,
  editorSelectionSlice,
} from "./selection/editor-selection-slice";
import {
  type EditorTransformSlice,
  editorTransformSlice,
} from "./selection/editor-transform-slice";
import {
  type EditorNodeQueriesSlice,
  editorNodeQueriesSlice,
} from "./selection/queries/editor-node-queries-slice";
import {
  type EditorPathEditingSlice,
  editorPathEditingSlice,
} from "./tools/editor-path-editing-slice";
import {
  type EditorTextEditingSlice,
  editorTextEditingSlice,
} from "./tools/editor-text-editing-slice";
import {
  type EditorToolsSlice,
  editorToolsSlice,
} from "./tools/editor-tools-slice";
import {
  createEditorViewportApi,
  type EditorViewportApi,
} from "./viewport/editor-viewport-api";

const installEditorSlices = (prototype: object, slices: readonly object[]) => {
  for (const slice of slices) {
    const descriptors = Object.getOwnPropertyDescriptors(slice);
    for (const descriptor of Object.values(descriptors)) {
      descriptor.enumerable = false;
    }
    Object.defineProperties(prototype, descriptors);
  }
};

export interface Editor
  extends
    EditorFields,
    EditorAppearancePresentationSlice,
    EditorAppearanceSlice,
    EditorMaskSlice,
    EditorDocumentSlice,
    EditorOptionsClipboardSlice,
    EditorPathCommandsSlice,
    EditorPathCornersSlice,
    EditorPathPointsSlice,
    EditorFontsSlice,
    EditorNodePresentationSlice,
    EditorNodeTreeSlice,
    EditorNodesSlice,
    EditorRasterSlice,
    EditorInspectionSlice,
    EditorPreviewSlice,
    EditorSelectionSlice,
    EditorTransformSlice,
    EditorNodeQueriesSlice,
    EditorPathEditingSlice,
    EditorTextEditingSlice,
    EditorToolsSlice {
  id: string;
}

export class Editor {
  readonly collaboration: EditorCollaborationApi;
  readonly history: EditorHistoryApi;
  readonly viewport: EditorViewportApi;
  private readonly externalContentHandlers =
    createDefaultExternalContentHandlers();

  constructor(options: EditorOptions = {}) {
    this.collaboration = createEditorCollaborationApi(this);
    this.history = createEditorHistoryApi(this);
    this.viewport = createEditorViewportApi(this);
    initializeEditorInstance(this, options);
  }

  mount(options?: { container?: HTMLElement | null }) {
    mountEditor(this, options);
  }

  getContainer(): HTMLElement | null {
    return this.container;
  }

  focus(options?: { focusContainer?: boolean }) {
    focusEditor(this, options);
  }

  blur() {
    commitOpenOptionScrub(this);
    blurEditor(this);
  }

  subscribe(listener: () => void) {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  notifyChange() {
    for (const listener of this.changeListeners) {
      listener();
    }
  }

  getIsFocused(): boolean {
    return this.getState().isFocused;
  }

  dispose() {
    this.rasterCheckpoints.dispose();
    disposeEditor(this);
  }

  getState() {
    return this.sessionStore.getState();
  }

  getDebugDump() {
    return getEditorDebugDump(this);
  }

  subscribeDirtyState(listener: () => void) {
    const unsubscribeStore = this.sessionStore.subscribe(listener);
    this.dirtyStateListeners.add(listener);

    return () => {
      unsubscribeStore();
      this.dirtyStateListeners.delete(listener);
    };
  }

  subscribeDocumentChange(listener: () => void) {
    const unsubscribeStore = this.store.listen(listener, {
      scope: "document",
    });
    this.documentHistoryListeners.add(listener);

    return () => {
      unsubscribeStore();
      this.documentHistoryListeners.delete(listener);
    };
  }

  notifyDirtyStateChanged() {
    for (const listener of this.dirtyStateListeners) {
      listener();
    }

    this.notifyChange();
  }

  registerExternalContentHandler<Type extends ExternalContentType>(
    type: Type,
    handler: ExternalContentHandler<Type> | null
  ) {
    (this.externalContentHandlers as Record<string, unknown>)[type] = handler;
  }

  putExternalContent<Type extends ExternalContentType>(
    content: Extract<ExternalContent, { type: Type }>
  ) {
    const handler = this.externalContentHandlers[
      content.type
    ] as ExternalContentHandler<Type> | null;

    return handler ? handler(this, content) : Promise.resolve(null);
  }

  run<T>(fn: () => T, { history = "record" }: { history?: HistoryMode } = {}) {
    if (history !== "ignore") {
      commitOpenOptionScrub(this);
    }

    return this.historyManager.run(fn, history);
  }
}

installEditorSlices(Editor.prototype, [
  editorAppearancePresentationSlice,
  editorAppearanceSlice,
  editorMaskSlice,
  editorDocumentSlice,
  editorOptionsClipboardSlice,
  editorPathCommandsSlice,
  editorPathCornersSlice,
  editorPathPointsSlice,
  editorFontsSlice,
  editorNodePresentationSlice,
  editorNodeTreeSlice,
  editorNodesSlice,
  editorRasterSlice,
  editorInspectionSlice,
  editorPreviewSlice,
  editorSelectionSlice,
  editorTransformSlice,
  editorNodeQueriesSlice,
  editorPathEditingSlice,
  editorTextEditingSlice,
  editorToolsSlice,
]);
