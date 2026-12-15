import {
  Editor,
  type PixelSelectionHost,
  type PunchAssetStore,
} from "@punchpress/engine";
import {
  createFontFaceDescriptor,
  DEFAULT_LOCAL_FONT,
  type PunchFontFace,
} from "@punchpress/punch-schema";
import { showEditorToast } from "@/components/ui/editor-toasts";
import { getPixelSelectionHost } from "../platform/ai/pixel-selection-host";
import {
  getInitialLocalFontCatalog,
  readBundledFontBytes,
  readLocalFontBytes,
  requestLocalFontCatalog,
} from "../platform/local-fonts";
import { createCanvas2dRasterRuntime } from "../platform/raster/canvas2d-raster-runtime";
import { getStoredLastUsedFont, rememberLastUsedFont } from "./default-font";

interface ConfiguredEditorOptions {
  assets?: PunchAssetStore;
  fontFaces?: PunchFontFace[];
  localFonts?: boolean;
  pixelSelectionHost?: PixelSelectionHost | null;
}

export const createConfiguredEditor = ({
  assets,
  fontFaces = [],
  localFonts = true,
  pixelSelectionHost = getPixelSelectionHost(),
}: ConfiguredEditorOptions = {}) => {
  const rasterSurface = createCanvas2dRasterRuntime();
  const editor = new Editor({
    assets,
    fontFaces,
    pixelSelectionHost,
    rasterSurface,
  });
  rasterSurface.onLayerError = (message) =>
    showEditorToast(editor, { message, type: "error", priority: "high" });

  applyFontFaces(editor, fontFaces, localFonts);

  if (!localFonts) {
    editor.getState().setFontCatalogState("ready");
    return editor;
  }

  const storedLastUsedFont = getStoredLastUsedFont();

  if (storedLastUsedFont) {
    editor.nodes.fonts.setDefault(storedLastUsedFont);
    editor.nodes.fonts.setLastUsed(storedLastUsedFont);
  }

  editor.nodes.fonts.setLastUsedPersistence(rememberLastUsedFont);
  editor.nodes.fonts.setLocalCatalogLoaders({
    getInitialCatalog: getInitialLocalFontCatalog,
    requestCatalog: requestLocalFontCatalog,
  });

  return editor;
};

export const applyFontFaces = (
  editor: Editor,
  fontFaces: PunchFontFace[],
  localFonts: boolean
) => {
  editor.nodes.fonts.setFaces(fontFaces);
  editor.nodes.fonts.setBytesLoader(
    localFonts ? readLocalFontBytes : readBundledFontBytes
  );
  editor.nodes.fonts.setBundled([
    DEFAULT_LOCAL_FONT,
    ...fontFaces.map(createFontFaceDescriptor),
  ]);
};
