import { Editor, type PixelSelectionHost } from "@punchpress/engine";
import { DEFAULT_LOCAL_FONT } from "@punchpress/punch-schema";
import { getPixelSelectionHost } from "../platform/ai/pixel-selection-host";
import {
  getInitialLocalFontCatalog,
  readLocalFontBytes,
  requestLocalFontCatalog,
} from "../platform/local-fonts";
import { createCanvas2dRasterRuntime } from "../platform/raster/canvas2d-raster-runtime";
import { getStoredLastUsedFont, rememberLastUsedFont } from "./default-font";

export const createConfiguredEditor = ({
  pixelSelectionHost = getPixelSelectionHost(),
}: {
  pixelSelectionHost?: PixelSelectionHost | null;
} = {}) => {
  const editor = new Editor({
    pixelSelectionHost,
    rasterSurface: createCanvas2dRasterRuntime(),
  });
  const storedLastUsedFont = getStoredLastUsedFont();

  if (storedLastUsedFont) {
    editor.setDefaultFont(storedLastUsedFont);
    editor.setLastUsedFont(storedLastUsedFont);
  }

  editor.setFontBytesLoader(readLocalFontBytes);
  editor.setBundledFonts([DEFAULT_LOCAL_FONT]);
  editor.setLastUsedFontPersistence(rememberLastUsedFont);
  editor.setLocalFontCatalogLoaders({
    getInitialCatalog: getInitialLocalFontCatalog,
    requestCatalog: requestLocalFontCatalog,
  });

  return editor;
};
