import {
  createLocalFontDescriptor,
  DEFAULT_LOCAL_FONT,
  findFontFace,
  getMissingDocumentFonts,
  type LocalFontCatalogResult,
  type LocalFontCatalogState,
  type LocalFontDescriptor,
  type LocalFontOption,
  type NodeDocument,
  type PunchFontFace,
} from "@punchpress/punch-schema";
import type { FontDescriptorInput } from "../document";
import type { Editor } from "../editor";
import type {
  EditorLocalFontCatalogLoader,
  EditorPersistLastUsedFont,
} from "../editor-types";
import {
  applyLocalFontCatalog as applyEditorLocalFontCatalog,
  getDefaultFont as getEditorDefaultFont,
  getFontAvailability as getEditorFontAvailability,
  getFontPreviewFamily as getEditorFontPreviewFamily,
  getFontPreviewState as getEditorFontPreviewState,
  getTextFallbackPreview as getEditorTextFallbackPreview,
  initializeLocalFonts as initializeEditorLocalFonts,
  loadLocalFontCatalog as loadEditorLocalFontCatalog,
  preloadFontOptions as preloadEditorFontOptions,
  preloadFonts as preloadEditorFonts,
  requestLocalFonts as requestEditorLocalFonts,
  setBundledFonts as setEditorBundledFonts,
  setLastUsedFont as setEditorLastUsedFont,
  setProjectFonts as setEditorProjectFonts,
} from "./fonts/font-catalog-actions";
import { createFontDiscovery } from "./fonts/font-discovery";
import type { FontBytesLoader } from "./fonts/font-loader";
import type { ProjectFontEntry, ProjectFontInput } from "./fonts/project-fonts";
import type { Bounds } from "./primitives/geometry-types";

type FontAvailability =
  | "action-required"
  | "available"
  | "error"
  | "load-error"
  | "loading"
  | "missing"
  | "permission-denied"
  | "unsupported";

export interface EditorFontsApi extends ReturnType<typeof createFontDiscovery> {
  applyLocalCatalog(catalog: LocalFontCatalogResult): void;
  readonly bootstrapError: string;
  readonly bootstrapState: "error" | "loading" | "ready";
  readonly catalogState: LocalFontCatalogState;
  getAvailability(
    font: LocalFontDescriptor | LocalFontOption
  ): FontAvailability;
  getDefault(): LocalFontDescriptor;
  getFontRevision(font: FontDescriptorInput): number;
  getMissing(ids?: readonly string[]): LocalFontDescriptor[];
  getPreviewFamily(font: LocalFontDescriptor | LocalFontOption): string;
  getPreviewState(
    font: LocalFontDescriptor | LocalFontOption
  ): "error" | "idle" | "loading" | "ready";
  getTextFallbackPreview(
    node: NodeDocument,
    geometry?: { bbox?: Bounds | null; ready?: boolean } | null
  ): {
    baselineOffset: number;
    fontFamily: string;
    fontSize: number;
    text: string;
    width: number;
  } | null;
  initializeLocal(): Promise<unknown>;
  loadLocalCatalog(
    loadCatalog: () => Promise<LocalFontCatalogResult>,
    options?: { force?: boolean }
  ): Promise<unknown>;
  preload(nodes?: readonly NodeDocument[]): void;
  preloadOptions(
    fonts: readonly (LocalFontDescriptor | LocalFontOption)[]
  ): void;
  requestLocal(): Promise<unknown>;
  readonly revision: number;
  setBundled(fonts: readonly (LocalFontDescriptor | LocalFontOption)[]): void;
  setBytesLoader(loadFontBytes: FontBytesLoader | null): void;
  setDefault(font: FontDescriptorInput): void;
  setFaces(fontFaces: readonly PunchFontFace[]): void;
  setLastUsed(font: LocalFontDescriptor | LocalFontOption): void;
  setLastUsedPersistence(
    persistLastUsedFont: EditorPersistLastUsedFont | null
  ): void;
  setLocalCatalogLoaders(loaders: {
    getInitialCatalog?: EditorLocalFontCatalogLoader | null;
    requestCatalog?: EditorLocalFontCatalogLoader | null;
  }): void;
  setProject(fonts: readonly ProjectFontInput[]): ProjectFontEntry[];
  subscribeFontState(
    font: FontDescriptorInput,
    listener: () => void
  ): () => void;
}

export const createEditorFontsApi = (editor: Editor): EditorFontsApi => ({
  ...createFontDiscovery(editor),
  get revision() {
    return editor.getState().fontRevision;
  },

  get bootstrapError() {
    return editor.getState().fontCatalogError;
  },

  get bootstrapState() {
    const fontCatalogState = editor.getState().fontCatalogState;

    if (fontCatalogState === "error") {
      return "error";
    }

    if (fontCatalogState === "loading") {
      return "loading";
    }

    return "ready";
  },

  get catalogState() {
    return editor.getState().fontCatalogState;
  },

  preload(nodes) {
    preloadEditorFonts(editor, nodes ?? editor.nodes.all);
  },

  preloadOptions(fonts) {
    preloadEditorFontOptions(editor, fonts);
  },

  getPreviewState(font) {
    return getEditorFontPreviewState(editor, font);
  },

  getFontRevision(font) {
    return editor.fonts.getFontRevision(font);
  },

  subscribeFontState(font, listener) {
    return editor.fonts.subscribeFontState(font, listener);
  },

  getPreviewFamily(font) {
    return getEditorFontPreviewFamily(editor, font);
  },

  getAvailability(font) {
    return getEditorFontAvailability(editor, font);
  },

  getTextFallbackPreview(node, geometry) {
    return getEditorTextFallbackPreview(editor, node, geometry);
  },

  getDefault() {
    return getEditorDefaultFont(editor);
  },

  getMissing(ids) {
    const nodes = ids
      ? ids
          .flatMap((id) => [id, ...editor.nodes.getDescendantLeafIds(id)])
          .map((id) => editor.nodes.get(id))
          .filter((node): node is NodeDocument => Boolean(node))
      : editor.nodes.all;
    return getMissingDocumentFonts(nodes, editor.availableFonts).filter(
      (font) => !findFontFace(editor.fonts.fontFaces, font)
    );
  },

  setDefault(font) {
    editor.defaultFont = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    editor.notifyChange();
  },

  setBundled(fonts) {
    setEditorBundledFonts(editor, fonts);
  },

  setProject(fonts) {
    return setEditorProjectFonts(editor, fonts);
  },

  setBytesLoader(loadFontBytes) {
    editor.fonts.setFontBytesLoader(loadFontBytes);
  },

  setFaces(fontFaces) {
    editor.fonts.fontFaces = fontFaces;
    editor.fonts.clearCache();
    editor.sessionStore.getState().bumpFontRevision();
  },

  setLocalCatalogLoaders({ getInitialCatalog, requestCatalog }) {
    editor.getInitialLocalFontCatalog = getInitialCatalog || null;
    editor.requestLocalFontCatalog = requestCatalog || null;
  },

  setLastUsedPersistence(persistLastUsedFont) {
    editor.persistLastUsedFont = persistLastUsedFont || null;
  },

  async initializeLocal() {
    return await initializeEditorLocalFonts(editor);
  },

  async requestLocal() {
    return await requestEditorLocalFonts(editor);
  },

  setLastUsed(font) {
    setEditorLastUsedFont(editor, font);
  },

  applyLocalCatalog(catalog) {
    applyEditorLocalFontCatalog(editor, catalog);
  },

  loadLocalCatalog(loadCatalog, options) {
    return loadEditorLocalFontCatalog(editor, loadCatalog, options);
  },
});
