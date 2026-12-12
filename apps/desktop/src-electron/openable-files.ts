import { readFile } from "node:fs/promises";
import path from "node:path";
import type {
  DesktopImageMimeType,
  DesktopOpenedImageResult,
  DesktopOpenedMultiFileItem,
  DesktopOpenedMultiFileResult,
  DesktopProjectFontFile,
} from "@punchpress/desktop-ipc";
import {
  readSiblingAssets,
  readSiblingProjectFonts,
} from "./workspace-folders.js";

// Files the app opens: `.svg` documents, and PNG/JPG images that become a
// new untitled document built around the image (never saved over the source,
// never listed in recents).
const IMAGE_MIME_TYPES: Record<string, DesktopImageMimeType> = {
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

export const OPEN_DIALOG_EXTENSIONS = ["svg", "png", "jpg", "jpeg"];

export type OpenableFileKind = "document" | "image";

export const getOpenableFileKind = (
  filePath: string
): OpenableFileKind | null => {
  const extension = path.extname(filePath).toLowerCase();

  if (extension === ".svg") {
    return "document";
  }

  return Object.hasOwn(IMAGE_MIME_TYPES, extension) ? "image" : null;
};

const toArrayBuffer = (buffer: Buffer): ArrayBuffer => {
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  ) as ArrayBuffer;
};

const stripFileExtension = (fileName: string) => {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex > 0 ? fileName.slice(0, dotIndex) : fileName;
};

const deriveMultiFileTitle = (filePaths: readonly string[]) => {
  if (filePaths.length === 0) {
    return "Untitled";
  }

  const firstBaseName =
    stripFileExtension(path.basename(filePaths[0])) || "Untitled";

  if (filePaths.length === 1) {
    return firstBaseName;
  }

  return `${firstBaseName} + ${filePaths.length - 1} more`;
};

export const readImageAtPath = async (
  filePath: string
): Promise<DesktopOpenedImageResult> => {
  const contents = await readFile(filePath);
  const extension = path.extname(filePath).toLowerCase();
  const mimeType = IMAGE_MIME_TYPES[extension];

  if (!mimeType) {
    throw new Error(`Unsupported image extension: ${extension}`);
  }

  return {
    contents: toArrayBuffer(contents),
    fileHandle: null,
    fileName: path.basename(filePath),
    kind: "image",
    mimeType,
  };
};

export const readMultiFileAtPaths = async (
  filePaths: readonly string[]
): Promise<DesktopOpenedMultiFileResult> => {
  const siblingAssetsByDir = new Map<string, Record<string, ArrayBuffer>>();
  const siblingFontsByDir = new Map<string, DesktopProjectFontFile[]>();
  const files: DesktopOpenedMultiFileItem[] = [];

  for (const filePath of filePaths) {
    const kind = getOpenableFileKind(filePath);

    if (kind === "image") {
      const contents = await readFile(filePath);
      const extension = path.extname(filePath).toLowerCase();
      const mimeType = IMAGE_MIME_TYPES[extension];
      if (!mimeType) {
        continue;
      }
      files.push({
        bytes: toArrayBuffer(contents),
        kind: "image",
        mimeType,
        name: path.basename(filePath),
      });
      continue;
    }

    if (kind === "document") {
      const directory = path.dirname(filePath);
      let assets = siblingAssetsByDir.get(directory);
      let fonts = siblingFontsByDir.get(directory);

      if (!(assets && fonts)) {
        const [loadedAssets, loadedFonts] = await Promise.all([
          readSiblingAssets(directory),
          readSiblingProjectFonts(directory),
        ]);
        assets = loadedAssets;
        fonts = loadedFonts;
        siblingAssetsByDir.set(directory, assets);
        siblingFontsByDir.set(directory, fonts);
      }

      files.push({
        ...(Object.keys(assets).length > 0 ? { assets } : {}),
        ...(fonts.length > 0 ? { fonts } : {}),
        kind: "svg",
        name: path.basename(filePath),
        text: await readFile(filePath, "utf8"),
      });
    }
  }

  return {
    files,
    kind: "multi-file",
    title: deriveMultiFileTitle(filePaths),
  };
};
