import {
  createLocalFontDescriptor,
  createLocalFontOption,
  getLocalFontId,
  type LocalFontCatalogResult,
  type LocalFontDescriptor,
  type LocalFontOption,
  type NodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { Bounds } from "../primitives/geometry-types";
import type { ProjectFontInput } from "./project-fonts";
import { resolveDefaultFont } from "./resolve-default-font";

export const preloadFonts = (
  editor: Editor,
  nodes: readonly NodeDocument[] = editor.nodes.all
) => {
  editor.fonts.preload(nodes);
};

const preloadDefaultFont = (editor: Editor) => {
  if (editor.availableFonts.length === 0) {
    return;
  }

  editor.fonts.preloadFont(editor.nodes.fonts.getDefault());
};

type FontInput = LocalFontDescriptor | LocalFontOption;

const mergeFontOptions = (
  ...fontLists: ReadonlyArray<ReadonlyArray<FontInput>>
) => {
  const fontsById = new Map<string, LocalFontOption>();

  for (const fonts of fontLists) {
    for (const font of fonts || []) {
      const option = createLocalFontOption(font);

      if (!fontsById.has(option.id)) {
        fontsById.set(option.id, option);
      }
    }
  }

  return [...fontsById.values()];
};

export const preloadFontOptions = (
  editor: Editor,
  fonts: readonly FontInput[]
) => {
  for (const font of fonts) {
    editor.fonts.preloadFont(font);
  }
};

export const getFontPreviewState = (editor: Editor, font: FontInput) => {
  return editor.fonts.getLoadState(font);
};

export const getFontPreviewFamily = (editor: Editor, font: FontInput) => {
  return editor.fonts.getEditableFontFamily(font);
};

export const getDefaultFont = (editor: Editor) => {
  return createLocalFontDescriptor(editor.defaultFont);
};

const fontOptionIdSets = new WeakMap<
  readonly LocalFontOption[],
  ReadonlySet<string>
>();

const getFontOptionIdSet = (
  fonts: readonly LocalFontOption[] | null | undefined
): ReadonlySet<string> | null => {
  if (!fonts || fonts.length === 0) {
    return null;
  }

  let ids = fontOptionIdSets.get(fonts);
  if (!ids) {
    ids = new Set(fonts.map((option) => option.id));
    fontOptionIdSets.set(fonts, ids);
  }

  return ids;
};

export const getFontAvailability = (editor: Editor, font: FontInput) => {
  const fontId = getLocalFontId(font);
  const isBundledOrProjectFont = Boolean(
    getFontOptionIdSet(editor.projectFonts)?.has(fontId) ||
    getFontOptionIdSet(editor.bundledFonts)?.has(fontId)
  );

  if (isBundledOrProjectFont) {
    return editor.fonts.getLoadState(font) === "error"
      ? "load-error"
      : "available";
  }

  const state = editor.nodes.fonts.catalogState;

  if (state !== "ready") {
    return state;
  }

  if (!getFontOptionIdSet(editor.availableFonts)?.has(fontId)) {
    return "missing";
  }

  return editor.fonts.getLoadState(font) === "error"
    ? "load-error"
    : "available";
};

export const getTextFallbackPreview = (
  editor: Editor,
  node: NodeDocument,
  geometry: { bbox?: Bounds | null; ready?: boolean } | null | undefined
) => {
  if (node.type !== "text" || geometry?.ready) {
    return null;
  }

  return {
    baselineOffset: -node.fontSize * 0.18,
    fontFamily: editor.fonts.getEditableFontFamily(node.font),
    fontSize: node.fontSize,
    text: node.text,
    width: geometry?.bbox?.width ?? 0,
  };
};

export const initializeLocalFonts = async (editor: Editor) => {
  const loader = editor.getInitialLocalFontCatalog;

  if (!loader) {
    return null;
  }

  return await editor.nodes.fonts.loadLocalCatalog(() => loader(), undefined);
};

export const requestLocalFonts = async (editor: Editor) => {
  const loader = editor.requestLocalFontCatalog;

  if (!loader) {
    return null;
  }

  editor.getState().setFontCatalogState("loading");
  return await editor.nodes.fonts.loadLocalCatalog(() => loader(), {
    force: true,
  });
};

export const setLastUsedFont = (editor: Editor, font: FontInput) => {
  const descriptor = createLocalFontDescriptor(font);
  editor.lastUsedFont = descriptor;
  editor.persistLastUsedFont?.(descriptor);
  editor.nodes.fonts.setDefault(descriptor);
};

export const setBundledFonts = (
  editor: Editor,
  fonts: readonly FontInput[] = []
) => {
  editor.bundledFonts = mergeFontOptions(fonts);
  editor.availableFonts = mergeFontOptions(
    editor.projectFonts || [],
    editor.bundledFonts,
    editor.availableFonts
  );

  const preferredFont = resolveDefaultFont(
    editor.availableFonts,
    editor.lastUsedFont
  );

  if (preferredFont) {
    editor.defaultFont = createLocalFontDescriptor(preferredFont);
  }

  editor.getState().bumpFontRevision();
  preloadDefaultFont(editor);
  preloadFonts(editor);
};

export const setProjectFonts = (
  editor: Editor,
  fontInputs: readonly ProjectFontInput[] = []
) => {
  const parsedEntries = editor.fonts.setProjectFonts(fontInputs);
  editor.projectFonts = mergeFontOptions(
    parsedEntries.map(
      (entry: { descriptor: LocalFontDescriptor }) => entry.descriptor
    )
  );
  editor.availableFonts = mergeFontOptions(
    editor.projectFonts,
    editor.bundledFonts || [],
    editor.availableFonts
  );

  editor.getState().bumpFontRevision();
  preloadFonts(editor);

  return parsedEntries;
};

export const loadLocalFontCatalog = (
  editor: Editor,
  loadCatalog: () => Promise<LocalFontCatalogResult>,
  { force = false } = {}
) => {
  if (!force && editor.localFontCatalogPromise) {
    return editor.localFontCatalogPromise;
  }

  editor.localFontCatalogPromise = loadCatalog()
    .then((catalog: LocalFontCatalogResult) => {
      editor.nodes.fonts.applyLocalCatalog(catalog);
      return catalog;
    })
    .catch((error: unknown) => {
      editor.localFontCatalogPromise = null;
      throw error;
    });

  return editor.localFontCatalogPromise;
};

export const applyLocalFontCatalog = (
  editor: Editor,
  catalog: LocalFontCatalogResult
) => {
  editor.availableFonts = mergeFontOptions(
    editor.projectFonts || [],
    editor.bundledFonts,
    catalog.fonts
  );

  const preferredFont = resolveDefaultFont(
    editor.availableFonts,
    editor.lastUsedFont
  );

  if (preferredFont) {
    editor.defaultFont = createLocalFontDescriptor(preferredFont);
  }

  editor.getState().setFontCatalogState(catalog.state, catalog.error);
  editor.getState().bumpFontRevision();
  preloadDefaultFont(editor);
  preloadFonts(editor);
};
