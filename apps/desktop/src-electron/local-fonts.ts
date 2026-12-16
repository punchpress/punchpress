import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DESKTOP_INVOKE_CHANNELS } from "@punchpress/desktop-ipc";
import { app } from "electron";
import {
  buildFontIndexFromDirectories,
  type IndexedFont,
} from "./local-font-index.js";
import { handleDesktopInvoke } from "./typed-ipc.js";

const FONT_INDEX_CACHE_FILE_NAME = "local-font-index-v1.json";
const FONT_DIRECTORIES = [
  "/System/Library/Fonts",
  "/Library/Fonts",
  path.join(os.homedir(), "Library/Fonts"),
];

let fontIndexPromise: Promise<Map<string, IndexedFont>> | null = null;

const getFontIndexCachePath = () => {
  try {
    return path.join(app.getPath("userData"), FONT_INDEX_CACHE_FILE_NAME);
  } catch {
    return null;
  }
};

const getFontIndex = () => {
  if (!fontIndexPromise) {
    fontIndexPromise = buildFontIndexFromDirectories(
      FONT_DIRECTORIES,
      getFontIndexCachePath()
    );
  }

  return fontIndexPromise;
};

export { buildFontIndexFromDirectories, type IndexedFont };

export const registerLocalFontHandlers = () => {
  setTimeout(() => {
    void getFontIndex().catch((error) => {
      console.error(error);
    });
  }, 0);

  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.fontsList, async () => {
    const fontIndex = await getFontIndex();

    return [...fontIndex.values()]
      .map(({ family, fullName, id, postscriptName, style }) => ({
        family,
        fullName,
        id,
        postscriptName,
        style,
      }))
      .sort((left, right) => left.fullName.localeCompare(right.fullName));
  });

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.fontsRead,
    async (_event, fontId) => {
      if (typeof fontId !== "string" || fontId.trim().length === 0) {
        return null;
      }

      const fontIndex = await getFontIndex();
      const indexedFont = fontIndex.get(fontId.trim().toLowerCase());

      if (!indexedFont) {
        return null;
      }

      const bytes = await readFile(indexedFont.filePath);
      return new Uint8Array(bytes);
    }
  );
};
