import {
  createEditorAppearanceApi,
  type EditorAppearanceApi,
} from "./appearance/editor-appearance-api";
import {
  createEditorCollaborationApi,
  type EditorCollaborationApi,
} from "./collaboration/editor-collaboration-api";
import { getEditorDebugDump } from "./debug-dump";
import {
  createEditorDocumentApi,
  type EditorDocumentApi,
} from "./document/editor-document-api";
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
  unmountEditor,
} from "./document/lifecycle/editor-lifecycle";
import { commitOpenOptionScrub } from "./document/options/set-option";
import { initializeEditorInstance } from "./editor-init";
import { createEditorNodesApi, type EditorNodesApi } from "./editor-nodes-api";
import type { EditorFields, EditorOptions } from "./editor-types";
import {
  createEditorHistoryApi,
  type EditorHistoryApi,
} from "./history/editor-history-api";
import type { HistoryMode } from "./history/history-manager";
import {
  createEditorRasterApi,
  type EditorRasterApi,
} from "./raster/editor-raster-api";
import {
  createEditorSelectionApi,
  type EditorSelectionApi,
} from "./selection/editor-selection-api";
import {
  createEditorToolsApi,
  type EditorToolsApi,
} from "./tools/editor-tools-api";
import {
  createEditorViewportApi,
  type EditorViewportApi,
} from "./viewport/editor-viewport-api";

// WARNING: Don't turn these into declare fields. Playwright 1.58's TypeScript loader rejects them, so e2e and perf runs die (2026-07).
export interface Editor extends EditorFields {
  id: string;
}

export class Editor {
  readonly appearance: EditorAppearanceApi;
  readonly collaboration: EditorCollaborationApi;
  readonly document: EditorDocumentApi;
  readonly history: EditorHistoryApi;
  readonly nodes: EditorNodesApi;
  readonly raster: EditorRasterApi;
  readonly selection: EditorSelectionApi;
  readonly tools: EditorToolsApi;
  readonly viewport: EditorViewportApi;
  private readonly externalContentHandlers =
    createDefaultExternalContentHandlers();

  constructor(options: EditorOptions = {}) {
    this.appearance = createEditorAppearanceApi(this);
    this.collaboration = createEditorCollaborationApi(this);
    this.document = createEditorDocumentApi(this);
    this.history = createEditorHistoryApi(this);
    this.nodes = createEditorNodesApi(this);
    this.raster = createEditorRasterApi(this);
    this.selection = createEditorSelectionApi(this);
    this.tools = createEditorToolsApi(this);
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

  unmount() {
    unmountEditor(this);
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
