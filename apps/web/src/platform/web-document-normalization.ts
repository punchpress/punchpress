import type {
  DesktopOpenedImageResult,
  DesktopOpenedMultiFileResult,
} from "@punchpress/desktop-ipc";
import type {
  OpenedFolderFontFile,
  OpenedMultiFileItem,
} from "@punchpress/engine";
import type {
  NormalizedDesktopDocument,
  PunchOpenedMultiFileCanvas,
  RawOpenedDocument,
  RawOpenedDocumentFile,
} from "./web-document-files-types";
import { normalizeDesktopFolder } from "./web-folder-workspace";

export const decodeText = (value: ArrayBuffer | string) =>
  typeof value === "string" ? value : new TextDecoder().decode(value);

const toUint8Array = (value: ArrayBuffer | Uint8Array): Uint8Array => {
  return value instanceof Uint8Array ? value : new Uint8Array(value);
};

const normalizeAssetsMap = (
  assets?: Record<string, ArrayBuffer | Uint8Array>
): Record<string, Uint8Array> | undefined => {
  if (!assets) {
    return undefined;
  }

  return Object.fromEntries(
    Object.entries(assets).map(([key, value]) => [key, toUint8Array(value)])
  );
};

const normalizeProjectFonts = (
  fonts?: Array<{
    bytes: ArrayBuffer | Uint8Array;
    fileName: string;
    relativePath: string;
  }>
): OpenedFolderFontFile[] | undefined => {
  if (!fonts) {
    return undefined;
  }

  return fonts.map((entry) => ({
    bytes: toUint8Array(entry.bytes),
    fileName: entry.fileName,
    relativePath: entry.relativePath,
  }));
};

export const normalizeOpenedMultiFile = (
  openedDocument: DesktopOpenedMultiFileResult
): PunchOpenedMultiFileCanvas => {
  const files: OpenedMultiFileItem[] = (openedDocument.files || []).map(
    (entry) =>
      entry.kind === "image"
        ? {
            bytes: toUint8Array(entry.bytes),
            kind: "image" as const,
            mimeType: entry.mimeType,
            name: entry.name,
          }
        : {
            ...(entry.assets
              ? { assets: normalizeAssetsMap(entry.assets) }
              : {}),
            ...(entry.fonts
              ? { fonts: normalizeProjectFonts(entry.fonts) }
              : {}),
            kind: "svg" as const,
            name: entry.name,
            text: entry.text,
          }
  );

  return {
    files,
    kind: "multi-file",
    title: openedDocument.title,
  };
};

export const normalizeDesktopDocument = (
  openedDocument: RawOpenedDocument | null
): NormalizedDesktopDocument | null => {
  if (!openedDocument) {
    return null;
  }

  if (openedDocument.kind === "folder") {
    return normalizeDesktopFolder(openedDocument);
  }

  if (openedDocument.kind === "image") {
    return openedDocument as DesktopOpenedImageResult;
  }

  if ("files" in openedDocument && openedDocument.kind === "multi-file") {
    return normalizeOpenedMultiFile(openedDocument);
  }

  const documentFile = openedDocument as RawOpenedDocumentFile;
  const contents = documentFile.fileName.toLowerCase().endsWith(".design")
    ? documentFile.contents
    : decodeText(documentFile.contents);

  const assets = normalizeAssetsMap(documentFile.assets);
  const projectFonts = normalizeProjectFonts(documentFile.projectFonts);

  return {
    ...documentFile,
    assets,
    contents,
    kind: undefined,
    projectFonts,
  };
};
