import type { OpenedMultiFileItem } from "@punchpress/engine";
import {
  DEFAULT_DOCUMENT_BASE_NAME,
  PUNCH_SVG_EXTENSION,
  PUNCH_SVG_MIME_TYPE,
} from "@punchpress/punch-schema";
import { fileOpen, fileSave } from "browser-fs-access";
import { rememberBrowserRecentDocument } from "./browser-recent-documents";
import type {
  DocumentSaveResult,
  PunchDocumentHandle,
  PunchOpenedDocumentFile,
} from "./web-document-files-types";
import {
  decodeText,
  normalizeDesktopDocument,
  normalizeOpenedMultiFile,
} from "./web-document-normalization";
import {
  clearRecentPunchDocumentFiles,
  getRecentPunchDocumentFiles,
  openRecentPunchDocumentFile,
} from "./web-document-recents";

export type {
  DocumentSaveResult,
  PunchDocumentHandle,
  PunchOpenedDocumentFile,
  PunchOpenedMultiFileCanvas,
  PunchRecentDocument,
} from "./web-document-files-types";
export {
  clearRecentPunchDocumentFiles,
  getRecentPunchDocumentFiles,
  normalizeDesktopDocument,
  normalizeOpenedMultiFile,
  openRecentPunchDocumentFile,
};

const PATH_SEPARATOR_PATTERN = /[/\\]/;
const OPENABLE_IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg"];
const OPENABLE_IMAGE_MIME_TYPES = ["image/png", "image/jpeg"];

const stripExtension = (value: string, extension: string) => {
  return value.toLowerCase().endsWith(extension)
    ? value.slice(0, -extension.length)
    : value;
};

export const getDocumentBaseName = (value?: string) => {
  const normalized = (value || DEFAULT_DOCUMENT_BASE_NAME).trim();

  return (
    stripExtension(
      normalized,
      normalized.toLowerCase().endsWith(".design")
        ? ".design"
        : PUNCH_SVG_EXTENSION
    ).trim() || DEFAULT_DOCUMENT_BASE_NAME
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

const isOpenableImageFile = (file: { name: string; type?: string }) => {
  const fileName = file.name.toLowerCase();

  return (
    OPENABLE_IMAGE_MIME_TYPES.includes(file.type ?? "") ||
    OPENABLE_IMAGE_EXTENSIONS.some((extension) => fileName.endsWith(extension))
  );
};

export const openDocumentFile = async (
  browserFs: { fileOpen?: typeof fileOpen } = {}
) => {
  const desktopDocumentFiles = getDesktopDocumentFiles();

  if (desktopDocumentFiles) {
    return normalizeDesktopDocument(await desktopDocumentFiles.openDocument());
  }

  const openBrowserFile = browserFs.fileOpen ?? fileOpen;

  try {
    const selected = await openBrowserFile({
      description: "Designs, SVG documents and images",
      excludeAcceptAllOption: true,
      extensions: [
        ".design",
        PUNCH_SVG_EXTENSION,
        ...OPENABLE_IMAGE_EXTENSIONS,
      ],
      mimeTypes: [
        "application/zip",
        PUNCH_SVG_MIME_TYPE,
        ...OPENABLE_IMAGE_MIME_TYPES,
      ],
      multiple: true,
    });
    const fileList = Array.isArray(selected) ? selected : [selected];

    if (fileList.length === 0) {
      return null;
    }

    if (fileList.length > 1) {
      if (fileList.some((file) => file.name.toLowerCase().endsWith(".design")))
        throw new Error("Open each .design document separately.");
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
      contents: file.name.toLowerCase().endsWith(".design")
        ? await file.arrayBuffer()
        : await file.text(),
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

export const openSvgImportFile = async (
  browserFs: { fileOpen?: typeof fileOpen } = {}
) => {
  const desktopDocumentFiles = getDesktopDocumentFiles();

  if (desktopDocumentFiles) {
    const opened = await desktopDocumentFiles.openSvg();
    return opened ? { ...opened, contents: decodeText(opened.contents) } : null;
  }

  const openBrowserFile = browserFs.fileOpen ?? fileOpen;

  try {
    const file = await openBrowserFile({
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

export const saveSvgDocumentFile = async (
  svgContents: string,
  baseName = DEFAULT_DOCUMENT_BASE_NAME,
  existingHandle: PunchDocumentHandle = null,
  browserFs: { fileSave?: typeof fileSave } = {}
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

  const saveBrowserFile = browserFs.fileSave ?? fileSave;

  try {
    const fileHandle = await saveBrowserFile(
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
