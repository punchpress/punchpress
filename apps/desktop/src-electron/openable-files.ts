import { readFile } from "node:fs/promises";
import path from "node:path";

// Files the app opens: `.punch` documents, and PNG/JPG images that become a
// new untitled document built around the image (never saved over the source,
// never listed in recents).
const IMAGE_MIME_TYPES = {
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
} as const;

export const OPEN_DIALOG_EXTENSIONS = ["punch", "png", "jpg", "jpeg"];

export type OpenableFileKind = "document" | "image";

export const getOpenableFileKind = (
  filePath: string
): OpenableFileKind | null => {
  const extension = path.extname(filePath).toLowerCase();

  if (extension === ".punch") {
    return "document";
  }

  return Object.hasOwn(IMAGE_MIME_TYPES, extension) ? "image" : null;
};

export interface DesktopOpenedImage {
  contents: ArrayBuffer;
  fileHandle: null;
  fileName: string;
  kind: "image";
  mimeType: string;
}

export const readImageAtPath = async (
  filePath: string
): Promise<DesktopOpenedImage> => {
  const contents = await readFile(filePath);
  const extension = path.extname(filePath).toLowerCase();

  return {
    contents: contents.buffer.slice(
      contents.byteOffset,
      contents.byteOffset + contents.byteLength
    ),
    fileHandle: null,
    fileName: path.basename(filePath),
    kind: "image",
    mimeType: IMAGE_MIME_TYPES[extension],
  };
};
