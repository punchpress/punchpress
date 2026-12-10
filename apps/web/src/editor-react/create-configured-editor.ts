import { Editor } from "@punchpress/engine";
import {
  createFontFaceDescriptor,
  DEFAULT_LOCAL_FONT,
} from "@punchpress/punch-schema";
import { createFontFaceBytesLoader } from "../embed/font-faces";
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

// Host font faces become bundled fonts whose bytes come from `src.url`.
export const applyFontFaces = (
  editor: Editor,
  fontFaces: PunchFontFace[],
  localFonts: boolean
) => {
  editor.setFontBytesLoader(
    createFontFaceBytesLoader(
      fontFaces,
      localFonts ? readLocalFontBytes : readBundledFontBytes
    )
  );
  editor.setBundledFonts([
    DEFAULT_LOCAL_FONT,
    ...fontFaces.map(createFontFaceDescriptor),
  ]);
};
