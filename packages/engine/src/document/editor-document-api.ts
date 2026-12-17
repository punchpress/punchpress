import type {
  ImageNodeDocument,
  NodeDocument,
  PunchSnapshot,
} from "@punchpress/punch-schema";
import { MAIN_LANE } from "@punchpress/store";
import type { MaskPart } from "../appearance";
import type { Editor } from "../editor";
import { createDesignApi } from "./design/design-api";
import {
  buildFolderWorkspaceAsync as buildEditorFolderWorkspaceAsync,
  buildFrameExportBundleAsync as buildEditorFrameExportBundleAsync,
  createDocumentShadowRecoverySnapshotAsync as createEditorShadowRecoverySnapshotAsync,
  newDocument as createNewEditorDocument,
  exportDocument as exportEditorDocument,
  exportSelectedArtboardSvg as exportEditorSelectedArtboardSvg,
  loadDocument as loadEditorDocument,
  loadFolderWorkspace as loadEditorFolderWorkspace,
  loadMultiFileCanvas as loadEditorMultiFileCanvas,
  loadSvgDocument as loadEditorSvgDocument,
  saveDocumentSvgAsync as saveEditorDocumentSvgAsync,
  serializeDocument as serializeEditorDocument,
  serializeDocumentAsync as serializeEditorDocumentAsync,
} from "./document-actions";
import {
  createEditorDocumentClipboardApi,
  type EditorDocumentClipboardApi,
} from "./editor-document-clipboard-api";
import {
  createEditorDocumentOptionsApi,
  type EditorDocumentOptionsApi,
} from "./editor-document-options-api";
import {
  createEditorDocumentPathsApi,
  type EditorDocumentPathsApi,
} from "./editor-document-paths-api";
import { exportLayers } from "./export-layers";
import {
  getDocumentThumbnail,
  getLayerThumbnail as getEditorLayerThumbnail,
  type LayerThumbnail,
} from "./layer-thumbnails";
import { openImage as openEditorImage } from "./open-image";
import { writeNodesToStore } from "./records/write-nodes";
import {
  type DocumentSaveCheckpoint,
  getDocumentSnapshot,
  isDocumentDirty,
  loadDocumentSnapshot,
} from "./snapshot";
import type {
  FolderWorkspaceBundle,
  OpenedFolderContents,
} from "./svg-document/folder-workspace";
import type { FrameExportBundle } from "./svg-document/frame-export-bundle";
import type { OpenedMultiFileCanvas } from "./svg-document/multi-file-open";
import type { ParseSvgDocumentOptions } from "./svg-document/parse-svg-document";
import {
  restoreFromShadowRecoverySnapshot,
  type ShadowRecoverySnapshot,
} from "./svg-document/shadow-recovery";
import { applyVectorization, canVectorize } from "./vectorize/apply";
import type { TraceArtwork } from "./vectorize/contour";

export interface EditorDocumentApi {
  canVectorize(id: string): boolean;
  applyVectorization(id: string, art: TraceArtwork): boolean;
  readonly design: ReturnType<typeof createDesignApi>;
  buildFolderWorkspaceAsync(options?: {
    skipFrameIds?: ReadonlySet<string>;
  }): Promise<FolderWorkspaceBundle>;
  buildFrameExportBundleAsync(
    frameIds: readonly string[],
    options?: { includeSvg?: boolean }
  ): Promise<FrameExportBundle>;
  readonly clipboard: EditorDocumentClipboardApi;
  createSaveCheckpoint(): DocumentSaveCheckpoint;
  createShadowRecoverySnapshotAsync(): Promise<ShadowRecoverySnapshot>;
  export(): Promise<string>;
  exportLayers(
    ids: readonly string[],
    options?: { transparent?: boolean }
  ): ReturnType<typeof exportLayers>;
  exportSelectedArtboardSvg(
    nodeId?: string | null,
    options?: { background?: string | null; metadata?: boolean }
  ): Promise<string | null>;
  getThumbnail(
    previewImage?: (node: ImageNodeDocument) => ImageNodeDocument
  ): string | null;
  getLayerThumbnail(nodeId: string, part?: MaskPart): LayerThumbnail | null;
  getSnapshot(): PunchSnapshot;
  readonly isDirty: boolean;
  load(contents: string): ReturnType<typeof loadEditorDocument>;
  loadFolderWorkspace(
    folder: OpenedFolderContents
  ): ReturnType<typeof loadEditorFolderWorkspace>;
  loadMultiFileCanvas(
    input: OpenedMultiFileCanvas
  ): ReturnType<typeof loadEditorMultiFileCanvas>;
  loadSnapshot(snapshot: PunchSnapshot): void;
  loadSvg(
    svgSource: string,
    options?: ParseSvgDocumentOptions
  ): ReturnType<typeof loadEditorSvgDocument>;
  markSaved(checkpoint?: DocumentSaveCheckpoint): void;
  readonly new: () => void;
  openImage(
    imageNode: ImageNodeDocument,
    options: { name: string }
  ): string | null;
  readonly options: EditorDocumentOptionsApi;
  readonly paths: EditorDocumentPathsApi;
  restoreShadowRecoverySnapshot(
    recovery: ShadowRecoverySnapshot,
    strippedSvgSource: string,
    resolveAssetBytes?: (
      relativePath: string
    ) => Promise<Uint8Array | null> | Uint8Array | null
  ): Promise<void>;
  saveSvgAsync(): Promise<string>;
  serialize(): string;
  serializeAsync(): Promise<string>;
  syncNodesFromStore(options?: { force?: boolean }): void;
  writeNodes(nodes: NodeDocument[]): NodeDocument[];
}

export const createEditorDocumentApi = (editor: Editor): EditorDocumentApi => {
  const clipboard = createEditorDocumentClipboardApi(editor);
  const optionsApi = createEditorDocumentOptionsApi(editor);
  const paths = createEditorDocumentPathsApi(editor);

  const api: EditorDocumentApi = {
    canVectorize: (id) => canVectorize(editor, id),
    applyVectorization: (id, art) => applyVectorization(editor, id, art),
    clipboard,
    design: createDesignApi(editor),
    options: optionsApi,
    paths,

    get isDirty() {
      return isDocumentDirty(editor);
    },

    exportLayers(ids, options) {
      return exportLayers(editor, ids, options);
    },
    async export() {
      return await exportEditorDocument(editor);
    },

    async saveSvgAsync() {
      return await saveEditorDocumentSvgAsync(editor);
    },

    async buildFolderWorkspaceAsync(options) {
      return await buildEditorFolderWorkspaceAsync(editor, options);
    },

    async buildFrameExportBundleAsync(frameIds, options) {
      return await buildEditorFrameExportBundleAsync(editor, frameIds, options);
    },

    async createShadowRecoverySnapshotAsync() {
      return await createEditorShadowRecoverySnapshotAsync(editor);
    },

    async exportSelectedArtboardSvg(nodeId, options = {}) {
      return await exportEditorSelectedArtboardSvg(
        editor,
        nodeId === undefined ? editor.selection.id : nodeId,
        options
      );
    },

    load(contents) {
      editor.raster.cancelResize();
      editor.rasterAspectRatioLocks.clear();
      return loadEditorDocument(editor, contents);
    },

    async loadSvg(svgSource, options) {
      editor.raster.cancelResize();
      editor.rasterAspectRatioLocks.clear();
      return await loadEditorSvgDocument(editor, svgSource, options);
    },

    async loadFolderWorkspace(folder) {
      editor.raster.cancelResize();
      editor.rasterAspectRatioLocks.clear();
      return await loadEditorFolderWorkspace(editor, folder);
    },

    async loadMultiFileCanvas(input) {
      editor.raster.cancelResize();
      editor.rasterAspectRatioLocks.clear();
      return await loadEditorMultiFileCanvas(editor, input);
    },

    openImage(imageNode, options) {
      return openEditorImage(editor, imageNode, options);
    },

    new() {
      editor.raster.cancelResize();
      editor.rasterAspectRatioLocks.clear();
      editor.raster.cancelStroke();
      createNewEditorDocument(editor);
    },

    serialize() {
      return serializeEditorDocument(editor);
    },

    async serializeAsync() {
      return await serializeEditorDocumentAsync(editor);
    },

    createSaveCheckpoint() {
      return {
        coverFrameId: api.design.coverFrameId,
        effects: editor.historyManager.getAppliedEffects(),
        records: editor.store.getRecords(),
      };
    },

    markSaved(checkpoint) {
      editor.savedCheckpoint = checkpoint ?? api.createSaveCheckpoint();
      editor.notifyDirtyStateChanged();
    },

    getThumbnail(previewImage = (node) => node) {
      return getDocumentThumbnail(editor, previewImage);
    },

    getLayerThumbnail(nodeId, part = "content") {
      return getEditorLayerThumbnail(editor, nodeId, part);
    },

    getSnapshot() {
      return getDocumentSnapshot(editor);
    },

    async restoreShadowRecoverySnapshot(
      recovery,
      strippedSvgSource,
      resolveAssetBytes
    ) {
      const restored = await restoreFromShadowRecoverySnapshot(
        recovery,
        strippedSvgSource,
        resolveAssetBytes
      );
      api.loadSnapshot(restored);
    },

    loadSnapshot(snapshot) {
      loadDocumentSnapshot(editor, snapshot, { lane: MAIN_LANE });
    },

    syncNodesFromStore({ force = false } = {}) {
      const nodes = editor.projection.project(editor.store.getRecords(), {
        force,
      });
      const wasEditing = editor.tools.textEditing.nodeId;
      editor.getState().receiveNodes(nodes);

      if (
        wasEditing &&
        !editor.tools.textEditing.nodeId &&
        editor.editingHistoryMark
      ) {
        editor.history.commit(editor.editingHistoryMark);
        editor.editingHistoryMark = null;
      }
    },

    writeNodes(nodes) {
      editor.isWritingNodes = true;

      try {
        writeNodesToStore(nodes, {
          onAssetWritten: (asset) => {
            void editor.assets.upload(asset);
          },
          projection: editor.projection,
          resolveSrc: (asset) => editor.assets.getSrc(asset),
          store: editor.store,
        });
      } finally {
        editor.isWritingNodes = false;
      }

      return editor.projection.project(editor.store.getRecords());
    },
  };

  return api;
};
