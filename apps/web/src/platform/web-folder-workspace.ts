import type { DesktopOpenedFolderResult } from "@punchpress/desktop-ipc";
import {
  type FolderWorkspaceBundle,
  type OpenedFolderContents,
  type OpenedFolderFontFile,
  type OpenedFolderVisualFile,
  WORKSPACE_COMMENTS_FILE_NAME,
} from "@punchpress/engine";
import {
  PUNCH_PASTEBOARD_FILE_NAME,
  PUNCH_WORKSPACE_FILE_NAME,
} from "@punchpress/punch-schema";
import {
  readBrowserFolder,
  writeBrowserFolderBundle,
} from "./web-folder-browser-io";

export type PunchFolderHandle = FileSystemDirectoryHandle | string | null;

export interface OpenedFolderWorkspace extends OpenedFolderContents {
  folderHandle: PunchFolderHandle;
  kind: "folder";
}

export interface SaveFolderWorkspaceResult {
  canceled: boolean;
  folderHandle: PunchFolderHandle;
  folderName: string | null;
}

declare global {
  interface Window {
    showDirectoryPicker?: (options?: {
      mode?: "read" | "readwrite";
    }) => Promise<FileSystemDirectoryHandle>;
  }
}

const isUserAbortError = (error: unknown) => {
  return error instanceof DOMException
    ? error.name === "AbortError"
    : error instanceof Error && error.name === "AbortError";
};

const toUint8Array = (value: ArrayBuffer | Uint8Array): Uint8Array => {
  return value instanceof Uint8Array ? value : new Uint8Array(value);
};

export const normalizeDesktopFolder = (
  opened: DesktopOpenedFolderResult | OpenedFolderWorkspace | null
): OpenedFolderWorkspace | null => {
  if (!opened) {
    return null;
  }

  const assets: Record<string, Uint8Array> = {};
  for (const [key, value] of Object.entries(opened.assets || {})) {
    assets[key] = toUint8Array(value);
  }

  const fonts: OpenedFolderFontFile[] = (opened.fonts || []).map((entry) => ({
    bytes: toUint8Array(entry.bytes),
    fileName: entry.fileName,
    relativePath: entry.relativePath,
  }));

  const rootVisualFiles: OpenedFolderVisualFile[] = (
    opened.rootVisualFiles || []
  ).map((entry) =>
    entry.kind === "image"
      ? {
          bytes: toUint8Array(entry.bytes),
          kind: "image" as const,
          mimeType: entry.mimeType,
          name: entry.name,
        }
      : {
          kind: "svg" as const,
          name: entry.name,
          text: entry.text,
        }
  );

  return {
    assets,
    commentsJson: opened.commentsJson ?? null,
    folderHandle: opened.folderHandle ?? null,
    folderName: opened.folderName || "Workspace",
    fonts,
    kind: "folder",
    manifestJson: opened.manifestJson ?? null,
    rootVisualFiles,
    svgFilesByName: opened.svgFilesByName || {},
  };
};

export const openFolderWorkspace =
  async (): Promise<OpenedFolderWorkspace | null> => {
    const desktopFiles = window.electron?.documentFiles;

    if (desktopFiles?.openFolder) {
      return normalizeDesktopFolder(await desktopFiles.openFolder());
    }

    if (typeof window.showDirectoryPicker !== "function") {
      throw new Error(
        "This browser does not support opening folders. Use Chrome, Edge, or the PunchPress desktop app."
      );
    }

    try {
      const dirHandle = await window.showDirectoryPicker({ mode: "readwrite" });
      return await readBrowserFolder(dirHandle);
    } catch (error) {
      if (isUserAbortError(error)) {
        return null;
      }
      throw error;
    }
  };

const toDesktopFolderFiles = (bundle: FolderWorkspaceBundle) => {
  const files: Array<{
    bytes?: ArrayBuffer;
    relativePath: string;
    text?: string;
  }> = [{ relativePath: PUNCH_WORKSPACE_FILE_NAME, text: bundle.manifestJson }];

  for (const [fileName, svg] of bundle.frameSvgs) {
    files.push({ relativePath: fileName, text: svg });
  }

  if (bundle.pasteboardSvg) {
    files.push({
      relativePath: PUNCH_PASTEBOARD_FILE_NAME,
      text: bundle.pasteboardSvg,
    });
  }

  if (bundle.commentsJson) {
    files.push({
      relativePath: WORKSPACE_COMMENTS_FILE_NAME,
      text: bundle.commentsJson,
    });
  }

  for (const [relativePath, bytes] of [...bundle.assets, ...bundle.fonts]) {
    files.push({
      bytes: bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      ) as ArrayBuffer,
      relativePath,
    });
  }

  return files;
};

export const saveFolderWorkspace = async (
  bundle: FolderWorkspaceBundle,
  baseName: string,
  existingHandle: PunchFolderHandle = null
): Promise<SaveFolderWorkspaceResult> => {
  const desktopFiles = window.electron?.documentFiles;

  if (desktopFiles?.saveFolder) {
    const result = await desktopFiles.saveFolder({
      defaultFolderName: baseName,
      files: toDesktopFolderFiles(bundle),
      folderPath: typeof existingHandle === "string" ? existingHandle : null,
    });

    return {
      canceled: result.canceled,
      folderHandle: result.canceled ? existingHandle : result.folderHandle,
      folderName: result.folderName,
    };
  }

  if (typeof window.showDirectoryPicker !== "function") {
    throw new Error(
      "This browser does not support saving folder workspaces. Save as a single .svg or use the PunchPress desktop app."
    );
  }

  try {
    const targetHandle =
      existingHandle && typeof existingHandle !== "string"
        ? existingHandle
        : await window.showDirectoryPicker({ mode: "readwrite" });

    await writeBrowserFolderBundle(targetHandle, bundle);

    return {
      canceled: false,
      folderHandle: targetHandle,
      folderName: targetHandle.name || baseName,
    };
  } catch (error) {
    if (isUserAbortError(error)) {
      return {
        canceled: true,
        folderHandle: existingHandle,
        folderName:
          existingHandle && typeof existingHandle !== "string"
            ? existingHandle.name
            : null,
      };
    }
    throw error;
  }
};
