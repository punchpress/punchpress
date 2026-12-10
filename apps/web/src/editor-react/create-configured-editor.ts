import { Editor } from "@punchpress/engine";
import { DEFAULT_LOCAL_FONT } from "@punchpress/punch-schema";
import {
  createFontFaceBytesLoader,
  toFontDescriptor,
} from "../embed/font-faces";
import type { PunchFontFace } from "../embed/types";
import {
  getInitialLocalFontCatalog,
  readBundledFontBytes,
  readLocalFontBytes,
  requestLocalFontCatalog,
} from "../platform/local-fonts";
import { createCanvas2dRasterRuntime } from "../platform/raster/canvas2d-raster-runtime";
import { getStoredLastUsedFont, rememberLastUsedFont } from "./default-font";

interface ConfiguredEditorOptions {
  fontFaces?: PunchFontFace[];
  localFonts?: boolean;
}

export const createConfiguredEditor = ({
  fontFaces = [],
  localFonts = true,
}: ConfiguredEditorOptions = {}) => {
  const editor = new Editor({
    rasterSurface: createCanvas2dRasterRuntime(),
  });

  editor.setFontBytesLoader(
    createFontFaceBytesLoader(
      fontFaces,
      localFonts ? readLocalFontBytes : readBundledFontBytes
    )
  );
  editor.setBundledFonts([
    DEFAULT_LOCAL_FONT,
    ...fontFaces.map(toFontDescriptor),
  ]);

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
