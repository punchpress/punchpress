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
import type { FontDescriptorInput } from "../document/state/store/editor-store-types";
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

export interface EditorFontsSlice {
  applyLocalFontCatalog(catalog: LocalFontCatalogResult): void;
  readonly bootstrapError: string;
  readonly bootstrapState: "error" | "loading" | "ready";
  readonly fontCatalogState: LocalFontCatalogState;
  readonly fontRevision: number;
  getDefaultFont(): LocalFontDescriptor;
  getFontAvailability(
    font: LocalFontDescriptor | LocalFontOption
  ): FontAvailability;
  getFontPreviewFamily(font: LocalFontDescriptor | LocalFontOption): string;
  getFontPreviewState(
    font: LocalFontDescriptor | LocalFontOption
  ): "error" | "idle" | "loading" | "ready";
  getMissingFonts(): LocalFontDescriptor[];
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
  initializeLocalFonts(): Promise<unknown>;
  loadLocalFontCatalog(
    loadCatalog: () => Promise<LocalFontCatalogResult>,
    options?: { force?: boolean }
  ): Promise<unknown>;
  preloadFontOptions(
    fonts: readonly (LocalFontDescriptor | LocalFontOption)[]
  ): void;
  preloadFonts(nodes?: readonly NodeDocument[]): void;
  requestLocalFonts(): Promise<unknown>;
  setBundledFonts(
    fonts: readonly (LocalFontDescriptor | LocalFontOption)[]
  ): void;
  setDefaultFont(font: FontDescriptorInput): void;
  setFontBytesLoader(loadFontBytes: FontBytesLoader | null): void;
  setFontFaces(fontFaces: readonly PunchFontFace[]): void;
  setLastUsedFont(font: LocalFontDescriptor | LocalFontOption): void;
  setLastUsedFontPersistence(
    persistLastUsedFont: EditorPersistLastUsedFont | null
  ): void;
  setLocalFontCatalogLoaders(loaders: {
    getInitialCatalog?: EditorLocalFontCatalogLoader | null;
    requestCatalog?: EditorLocalFontCatalogLoader | null;
  }): void;
  setProjectFonts(fonts: readonly ProjectFontInput[]): ProjectFontEntry[];
}

export const editorFontsSlice: EditorFontsSlice & ThisType<Editor> = {
  get fontRevision() {
    return this.getState().fontRevision;
  },

  get bootstrapError() {
    return this.getState().fontCatalogError;
  },

  get bootstrapState() {
    const fontCatalogState = this.getState().fontCatalogState;

    if (fontCatalogState === "error") {
      return "error";
    }

    if (fontCatalogState === "loading") {
      return "loading";
    }

    return "ready";
  },

  get fontCatalogState() {
    return this.getState().fontCatalogState;
  },

  preloadFonts(nodes) {
    preloadEditorFonts(this, nodes ?? this.nodes);
  },

  preloadFontOptions(fonts) {
    preloadEditorFontOptions(this, fonts);
  },

  getFontPreviewState(font) {
    return getEditorFontPreviewState(this, font);
  },

  getFontPreviewFamily(font) {
    return getEditorFontPreviewFamily(this, font);
  },

  getFontAvailability(font) {
    return getEditorFontAvailability(this, font);
  },

  getTextFallbackPreview(node, geometry) {
    return getEditorTextFallbackPreview(this, node, geometry);
  },

  getDefaultFont() {
    return getEditorDefaultFont(this);
  },

  getMissingFonts() {
    return getMissingDocumentFonts(this.nodes, this.availableFonts).filter(
      (font) => !findFontFace(this.fonts.fontFaces, font)
    );
  },

  setDefaultFont(font) {
    this.defaultFont = createLocalFontDescriptor(font || DEFAULT_LOCAL_FONT);
    this.notifyChange();
  },

  setBundledFonts(fonts) {
    setEditorBundledFonts(this, fonts);
  },

  setProjectFonts(fonts) {
    return setEditorProjectFonts(this, fonts);
  },

  setFontBytesLoader(loadFontBytes) {
    this.fonts.setFontBytesLoader(loadFontBytes);
  },

  setFontFaces(fontFaces) {
    this.fonts.fontFaces = fontFaces;
    this.fonts.cache.clear();
    this.sessionStore.getState().bumpFontRevision();
  },

  setLocalFontCatalogLoaders({ getInitialCatalog, requestCatalog }) {
    this.getInitialLocalFontCatalog = getInitialCatalog || null;
    this.requestLocalFontCatalog = requestCatalog || null;
  },

  setLastUsedFontPersistence(persistLastUsedFont) {
    this.persistLastUsedFont = persistLastUsedFont || null;
  },

  async initializeLocalFonts() {
    return await initializeEditorLocalFonts(this);
  },

  async requestLocalFonts() {
    return await requestEditorLocalFonts(this);
  },

  setLastUsedFont(font) {
    setEditorLastUsedFont(this, font);
  },

  applyLocalFontCatalog(catalog) {
    applyEditorLocalFontCatalog(this, catalog);
  },

  loadLocalFontCatalog(loadCatalog, options) {
    return loadEditorLocalFontCatalog(this, loadCatalog, options);
  },
};
