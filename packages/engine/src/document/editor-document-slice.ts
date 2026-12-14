import type {
  ImageNodeDocument,
  LocalFontCatalogState,
  LocalFontDescriptor,
  NodeDocument,
  PunchSnapshot,
} from "@punchpress/punch-schema";
import { MAIN_LANE } from "@punchpress/store";
import type { MaskPart } from "../appearance";
import type { Editor } from "../editor";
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
import type {
  ExternalVisualEditInfo,
  ParseSvgDocumentOptions,
} from "./svg-document/parse-svg-document";
import {
  restoreFromShadowRecoverySnapshot,
  type ShadowRecoverySnapshot,
} from "./svg-document/shadow-recovery";

export interface EditorDocumentSlice {
  buildFolderWorkspaceAsync(): Promise<FolderWorkspaceBundle>;
  buildFrameExportBundleAsync(
    frameIds: readonly string[],
    options?: { includeSvg?: boolean }
  ): Promise<FrameExportBundle>;
  createDocumentSaveCheckpoint(): DocumentSaveCheckpoint;
  createShadowRecoverySnapshotAsync(): Promise<ShadowRecoverySnapshot>;
  exportDocument(): Promise<string>;
  exportSelectedArtboardSvg(
    nodeId?: string | null,
    options?: { metadata?: boolean; background?: string | null }
  ): Promise<string | null>;
  getLayerThumbnail(nodeId: string, part?: MaskPart): LayerThumbnail | null;
  getSnapshot(): PunchSnapshot;
  readonly isDirty: boolean;
  loadDocument(contents: string): {
    catalogState: LocalFontCatalogState;
    missingFonts: LocalFontDescriptor[];
    replacementFont: null;
  };
  loadFolderWorkspace(folder: OpenedFolderContents): Promise<
    | {
        catalogState?: undefined;
        empty: true;
        externalVisualEdits?: undefined;
        folderName: string;
        importedFileCount?: undefined;
        missingFonts?: undefined;
        rehydratedFromSourceIds?: undefined;
        replacementFont?: undefined;
        tier: 3;
      }
    | {
        catalogState: LocalFontCatalogState;
        empty: false;
        externalVisualEdits: ExternalVisualEditInfo[];
        folderName: string;
        importedFileCount: number;
        missingFonts: LocalFontDescriptor[];
        rehydratedFromSourceIds: string[];
        replacementFont: null;
        tier: 1 | 2;
      }
  >;
  loadMultiFileCanvas(input: OpenedMultiFileCanvas): Promise<{
    catalogState: LocalFontCatalogState;
    externalVisualEdits: ExternalVisualEditInfo[];
    importedFileCount: number;
    missingFonts: LocalFontDescriptor[];
    rehydratedFromSourceIds: string[];
    replacementFont: null;
    title: string;
  }>;
  loadSnapshot(snapshot: PunchSnapshot): void;
  loadSvgDocument(
    svgSource: string,
    options?: ParseSvgDocumentOptions
  ): Promise<{
    catalogState: LocalFontCatalogState;
    externalVisualEdits: ExternalVisualEditInfo[];
    fontFiles: string[];
    isPunchPressSvg: boolean;
    missingFonts: LocalFontDescriptor[];
    permissiveImportedCount: number;
    rehydratedFromSourceIds: string[];
    replacementFont: null;
  }>;
  markDocumentSaved(checkpoint?: DocumentSaveCheckpoint): void;
  newDocument(): void;
  openImage(
    imageNode: ImageNodeDocument,
    options: { name: string }
  ): string | null;
  restoreShadowRecoverySnapshot(
    recovery: ShadowRecoverySnapshot,
    strippedSvgSource: string,
    resolveAssetBytes?: (
      relativePath: string
    ) => Promise<Uint8Array | null> | Uint8Array | null
  ): Promise<void>;
  saveDocumentSvgAsync(): Promise<string>;
  serializeDocument(): string;
  serializeDocumentAsync(): Promise<string>;
  syncNodesFromStore(options?: { force?: boolean }): void;
  writeNodes(nodes: NodeDocument[]): NodeDocument[];
}

export const editorDocumentSlice: EditorDocumentSlice & ThisType<Editor> = {
  get isDirty() {
    return isDocumentDirty(this);
  },

  async exportDocument() {
    return await exportEditorDocument(this);
  },

  async saveDocumentSvgAsync() {
    return await saveEditorDocumentSvgAsync(this);
  },

  async buildFolderWorkspaceAsync() {
    return await buildEditorFolderWorkspaceAsync(this);
  },

  async buildFrameExportBundleAsync(frameIds, options) {
    return await buildEditorFrameExportBundleAsync(this, frameIds, options);
  },

  async createShadowRecoverySnapshotAsync() {
    return await createEditorShadowRecoverySnapshotAsync(this);
  },

  async exportSelectedArtboardSvg(nodeId, options = {}) {
    return await exportEditorSelectedArtboardSvg(
      this,
      nodeId === undefined ? this.selectedNodeId : nodeId,
      options
    );
  },

  loadDocument(contents) {
    this.raster.cancelResize();
    this.rasterAspectRatioLocks.clear();
    return loadEditorDocument(this, contents);
  },

  async loadSvgDocument(svgSource, options) {
    this.raster.cancelResize();
    this.rasterAspectRatioLocks.clear();
    return await loadEditorSvgDocument(this, svgSource, options);
  },

  async loadFolderWorkspace(folder) {
    this.raster.cancelResize();
    this.rasterAspectRatioLocks.clear();
    return await loadEditorFolderWorkspace(this, folder);
  },

  async loadMultiFileCanvas(input) {
    this.raster.cancelResize();
    this.rasterAspectRatioLocks.clear();
    return await loadEditorMultiFileCanvas(this, input);
  },

  openImage(imageNode, options) {
    return openEditorImage(this, imageNode, options);
  },

  newDocument() {
    this.raster.cancelResize();
    this.rasterAspectRatioLocks.clear();
    this.raster.cancelStroke();
    createNewEditorDocument(this);
  },

  serializeDocument() {
    return serializeEditorDocument(this);
  },

  async serializeDocumentAsync() {
    return await serializeEditorDocumentAsync(this);
  },

  createDocumentSaveCheckpoint() {
    return {
      effects: this.historyManager.getAppliedEffects(),
      records: this.store.getRecords(),
    };
  },

  markDocumentSaved(checkpoint) {
    this.savedCheckpoint = checkpoint ?? this.createDocumentSaveCheckpoint();
    this.notifyDirtyStateChanged();
  },

  getLayerThumbnail(nodeId, part = "content") {
    return getEditorLayerThumbnail(this, nodeId, part);
  },

  getSnapshot() {
    return getDocumentSnapshot(this);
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
    this.loadSnapshot(restored);
  },

  loadSnapshot(snapshot) {
    loadDocumentSnapshot(this, snapshot, { lane: MAIN_LANE });
  },

  syncNodesFromStore({ force = false } = {}) {
    const nodes = this.projection.project(this.store.getRecords(), { force });
    const wasEditing = this.editingNodeId;
    this.getState().receiveNodes(nodes);

    if (wasEditing && !this.editingNodeId && this.editingHistoryMark) {
      this.history.commit(this.editingHistoryMark);
      this.editingHistoryMark = null;
    }
  },

  writeNodes(nodes) {
    this.isWritingNodes = true;

    try {
      writeNodesToStore(nodes, {
        onAssetWritten: (asset) => {
          void this.assets.upload(asset);
        },
        projection: this.projection,
        resolveSrc: (asset) => this.assets.getSrc(asset),
        store: this.store,
      });
    } finally {
      this.isWritingNodes = false;
    }

    return this.projection.project(this.store.getRecords());
  },
};
