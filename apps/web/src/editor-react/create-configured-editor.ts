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
  const editor = new Editor({
    assets,
    fontFaces,
    pixelSelectionHost,
    rasterSurface: createCanvas2dRasterRuntime(),
  });

  applyFontFaces(editor, fontFaces, localFonts);

  if (!localFonts) {
    editor.getState().setFontCatalogState("ready");
    return editor;
  }

  const storedLastUsedFont = getStoredLastUsedFont();

  if (storedLastUsedFont) {
    editor.setDefaultFont(storedLastUsedFont);
    editor.setLastUsedFont(storedLastUsedFont);
  }

  editor.setLastUsedFontPersistence(rememberLastUsedFont);
  editor.setLocalFontCatalogLoaders({
    getInitialCatalog: getInitialLocalFontCatalog,
    requestCatalog: requestLocalFontCatalog,
  });

  return editor;
};

// Host font faces load through the editor (they win over local fonts) and
// list in the font catalog as bundled fonts.
export const applyFontFaces = (
  editor: Editor,
  fontFaces: PunchFontFace[],
  localFonts: boolean
) => {
  editor.setFontFaces(fontFaces);
  editor.setFontBytesLoader(
    localFonts ? readLocalFontBytes : readBundledFontBytes
  );
  editor.setBundledFonts([
    DEFAULT_LOCAL_FONT,
    ...fontFaces.map(createFontFaceDescriptor),
  ]);
};
