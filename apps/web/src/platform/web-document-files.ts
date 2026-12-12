import type {
  DesktopOpenedImageResult,
  DesktopOpenedMultiFileResult,
} from "@punchpress/desktop-ipc";
import type {
  OpenedFolderFontFile,
  OpenedMultiFileItem,
} from "@punchpress/engine";
import {
  DEFAULT_DOCUMENT_BASE_NAME,
  PUNCH_SVG_EXTENSION,
  PUNCH_SVG_MIME_TYPE,
} from "@punchpress/punch-schema";
import { fileOpen, fileSave } from "browser-fs-access";
import {
  clearBrowserRecentDocuments,
  getBrowserRecentDocuments,
  openBrowserRecentDocument,
  rememberBrowserRecentDocument,
} from "./browser-recent-documents";
import type {
  DocumentSaveResult,
  NormalizedDesktopDocument,
  PunchDocumentHandle,
  PunchOpenedDocumentFile,
  PunchOpenedMultiFileCanvas,
  PunchRecentDocument,
  RawOpenedDocument,
  RawOpenedDocumentFile,
} from "./web-document-files-types";
import { normalizeDesktopFolder } from "./web-folder-workspace";

export type {
  DocumentSaveResult,
  PunchDocumentHandle,
  PunchOpenedDocumentFile,
  PunchOpenedMultiFileCanvas,
  PunchRecentDocument,
} from "./web-document-files-types";

const PATH_SEPARATOR_PATTERN = /[/\\]/;

const stripExtension = (value: string, extension: string) => {
  return value.toLowerCase().endsWith(extension)
    ? value.slice(0, -extension.length)
    : value;
};

const decodeText = (value: ArrayBuffer | string) =>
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
  const contents = decodeText(documentFile.contents);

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

export const getDocumentBaseName = (value?: string) => {
  const normalized = (value || DEFAULT_DOCUMENT_BASE_NAME).trim();

  return (
    stripExtension(normalized, PUNCH_SVG_EXTENSION).trim() ||
    DEFAULT_DOCUMENT_BASE_NAME
  );
};

const getHandleFileName = (handle: PunchDocumentHandle) => {
  if (!handle) {
    return null;
  }

  if (typeof handle === "string") {
    const segments = handle.split(PATH_SEPARATOR_PATTERN);
    return segments.at(-1) || null;
  }

  return handle.name || null;
};

const getDesktopDocumentFiles = () => {
  return window.electron?.documentFiles || null;
};

const isUserAbortError = (error: unknown) => {
  return error instanceof DOMException
    ? error.name === "AbortError"
    : error instanceof Error && error.name === "AbortError";
};

// PNG and JPG open as new documents built around the image.
const OPENABLE_IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg"];
const OPENABLE_IMAGE_MIME_TYPES = ["image/png", "image/jpeg"];

const isOpenableImageFile = (file: { name: string; type?: string }) => {
  const fileName = file.name.toLowerCase();

  return (
    OPENABLE_IMAGE_MIME_TYPES.includes(file.type ?? "") ||
    OPENABLE_IMAGE_EXTENSIONS.some((extension) => fileName.endsWith(extension))
  );
};

export const openDocumentFile = async () => {
  const desktopDocumentFiles = getDesktopDocumentFiles();

  if (desktopDocumentFiles) {
    return normalizeDesktopDocument(await desktopDocumentFiles.openDocument());
  }

  try {
    const selected = await fileOpen({
      description: "SVG documents and images",
      excludeAcceptAllOption: true,
      extensions: [PUNCH_SVG_EXTENSION, ...OPENABLE_IMAGE_EXTENSIONS],
      mimeTypes: [PUNCH_SVG_MIME_TYPE, ...OPENABLE_IMAGE_MIME_TYPES],
      multiple: true,
    });
    const fileList = Array.isArray(selected) ? selected : [selected];

    if (fileList.length === 0) {
      return null;
    }

    if (fileList.length > 1) {
      const items: OpenedMultiFileItem[] = [];

      for (const file of fileList) {
        if (isOpenableImageFile(file)) {
          const mimeType =
            file.type === "image/jpeg" ||
            file.name.toLowerCase().endsWith(".jpg") ||
            file.name.toLowerCase().endsWith(".jpeg")
              ? ("image/jpeg" as const)
              : ("image/png" as const);
          items.push({
            bytes: new Uint8Array(await file.arrayBuffer()),
            kind: "image",
            mimeType,
            name: file.name,
          });
          continue;
        }

        items.push({
          kind: "svg",
          name: file.name,
          text: await file.text(),
        });
      }

      return {
        files: items,
        kind: "multi-file" as const,
      };
    }

    const file = fileList[0];

    if (isOpenableImageFile(file)) {
      return { contents: file, fileName: file.name, kind: "image" as const };
    }

    const openedDocument: PunchOpenedDocumentFile = {
      contents: await file.text(),
      fileHandle: file.handle || null,
      fileName: file.name,
    };

    if (file.handle) {
      await rememberBrowserRecentDocument(file.handle);
    }

    return openedDocument;
  } catch (error) {
    if (isUserAbortError(error)) {
      return null;
    }

    throw error;
  }
};

export const openSvgImportFile = async () => {
  const desktopDocumentFiles = getDesktopDocumentFiles();

  if (desktopDocumentFiles) {
    const opened = await desktopDocumentFiles.openSvg();
    return opened ? { ...opened, contents: decodeText(opened.contents) } : null;
  }

  try {
    const file = await fileOpen({
      description: "SVG artwork",
      excludeAcceptAllOption: true,
      extensions: [PUNCH_SVG_EXTENSION],
      mimeTypes: [PUNCH_SVG_MIME_TYPE],
    });

    return {
      contents: await file.text(),
      fileHandle: file.handle || null,
      fileName: file.name,
    };
  } catch (error) {
    if (isUserAbortError(error)) {
      return null;
    }

    throw error;
  }
};

export const openRecentPunchDocumentFile = (
  recentDocument: PunchRecentDocument
) => {
  const desktopDocumentFiles = getDesktopDocumentFiles();

  if (desktopDocumentFiles) {
    return recentDocument.filePath
      ? desktopDocumentFiles
          .openRecentDocument(recentDocument.filePath)
          .then(normalizeDesktopDocument)
      : Promise.resolve(null);
  }

  return recentDocument.fileHandle
    ? openBrowserRecentDocument(
        recentDocument.fileHandle,
        recentDocument.fileName
      ).then(normalizeDesktopDocument)
    : Promise.resolve(null);
};

export const getRecentPunchDocumentFiles = () => {
  const desktopDocumentFiles = getDesktopDocumentFiles();

  if (desktopDocumentFiles) {
    return desktopDocumentFiles.getRecentDocuments().then((recentDocuments) => {
      return recentDocuments.map((recentDocument) => ({
        fileHandle: null,
        fileName: recentDocument.fileName,
        filePath: recentDocument.filePath,
        id: recentDocument.filePath,
        lastOpenedAt: recentDocument.lastOpenedAt,
      }));
    });
  }

  return getBrowserRecentDocuments().then((recentDocuments) => {
    return recentDocuments.map((recentDocument) => ({
      ...recentDocument,
      filePath: null,
    }));
  });
};

export const clearRecentPunchDocumentFiles = async () => {
  const desktopDocumentFiles = getDesktopDocumentFiles();

  if (desktopDocumentFiles) {
    await desktopDocumentFiles.clearRecentDocuments();
    return [];
  }

  return clearBrowserRecentDocuments();
};

export const saveSvgDocumentFile = async (
  svgContents: string,
  baseName = DEFAULT_DOCUMENT_BASE_NAME,
  existingHandle: PunchDocumentHandle = null
): Promise<DocumentSaveResult> => {
  const desktopDocumentFiles = getDesktopDocumentFiles();
  const defaultFileName = `${getDocumentBaseName(baseName)}${PUNCH_SVG_EXTENSION}`;

  if (desktopDocumentFiles) {
    const result = await desktopDocumentFiles.saveDocument({
      contents: svgContents,
      defaultFileName,
      directoryPath: typeof existingHandle === "string" ? existingHandle : null,
      fileHandle: typeof existingHandle === "string" ? existingHandle : null,
    });

    return {
      canceled: result.canceled,
      fileHandle: result.canceled ? existingHandle : result.fileHandle,
      fileName: result.fileName || getHandleFileName(existingHandle),
    };
  }

  const browserHandle =
    existingHandle &&
    typeof existingHandle !== "string" &&
    existingHandle.kind === "file"
      ? existingHandle
      : null;

  try {
    const fileHandle = await fileSave(
      new Blob([svgContents], {
        type: PUNCH_SVG_MIME_TYPE,
      }),
      {
        description: "PunchPress SVG document",
        excludeAcceptAllOption: true,
        extensions: [PUNCH_SVG_EXTENSION],
        fileName: defaultFileName,
        mimeTypes: [PUNCH_SVG_MIME_TYPE],
      },
      browserHandle
    );
    const savedHandle = fileHandle || browserHandle;

    if (savedHandle) {
      await rememberBrowserRecentDocument(savedHandle);
    }

    return {
      canceled: false,
      fileHandle: savedHandle || existingHandle,
      fileName:
        savedHandle?.name ||
        getHandleFileName(existingHandle) ||
        defaultFileName,
    };
  } catch (error) {
    if (isUserAbortError(error)) {
      return {
        canceled: true,
        fileHandle: existingHandle,
        fileName: getHandleFileName(existingHandle),
      };
    }

    throw error;
  }
};
