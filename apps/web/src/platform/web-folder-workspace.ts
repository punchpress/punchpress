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

interface IterableDirectoryHandle extends FileSystemDirectoryHandle {
  entries: () => AsyncIterableIterator<
    [string, FileSystemDirectoryHandle | FileSystemFileHandle]
  >;
}

const ASSETS_PREFIX_RE = /^assets\//;
const FONTS_PREFIX_RE = /^fonts\//;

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

const readSubdirectoryFiles = async (
  dirHandle: FileSystemDirectoryHandle,
  subDirName: string
): Promise<Array<{ bytes: Uint8Array; name: string }>> => {
  try {
    const subDir = (await dirHandle.getDirectoryHandle(
      subDirName
    )) as IterableDirectoryHandle;
    const files: Array<{ bytes: Uint8Array; name: string }> = [];

    for await (const [name, handle] of subDir.entries()) {
      if (handle.kind !== "file") {
        continue;
      }
      const file = await handle.getFile();
      files.push({
        bytes: new Uint8Array(await file.arrayBuffer()),
        name,
      });
    }

    return files;
  } catch {
    return [];
  }
};

const readBrowserFolder = async (
  dirHandle: FileSystemDirectoryHandle
): Promise<OpenedFolderWorkspace> => {
  let manifestJson: string | null = null;
  let commentsJson: string | null = null;
  const svgFilesByName: Record<string, string> = {};
  const rootVisualFiles: OpenedFolderVisualFile[] = [];
  const iterableDir = dirHandle as IterableDirectoryHandle;

  for await (const [name, handle] of iterableDir.entries()) {
    if (handle.kind !== "file") {
      continue;
    }

    const file = await handle.getFile();
    const lower = name.toLowerCase();

    if (lower === PUNCH_WORKSPACE_FILE_NAME) {
      manifestJson = await file.text();
      continue;
    }

    if (lower === WORKSPACE_COMMENTS_FILE_NAME) {
      commentsJson = await file.text();
      continue;
    }

    if (lower.endsWith(".svg")) {
      const text = await file.text();
      svgFilesByName[name] = text;
      rootVisualFiles.push({ kind: "svg", name, text });
      continue;
    }

    if (lower.endsWith(".png")) {
      rootVisualFiles.push({
        bytes: new Uint8Array(await file.arrayBuffer()),
        kind: "image",
        mimeType: "image/png",
        name,
      });
      continue;
    }

    if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
      rootVisualFiles.push({
        bytes: new Uint8Array(await file.arrayBuffer()),
        kind: "image",
        mimeType: "image/jpeg",
        name,
      });
    }
  }

  const assets: Record<string, Uint8Array> = {};
  for (const file of await readSubdirectoryFiles(dirHandle, "assets")) {
    assets[`assets/${file.name}`] = file.bytes;
  }

  const fonts: OpenedFolderFontFile[] = [];
  for (const file of await readSubdirectoryFiles(dirHandle, "fonts")) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".otf") || lower.endsWith(".ttf")) {
      fonts.push({
        bytes: file.bytes,
        fileName: file.name,
        relativePath: `fonts/${file.name}`,
      });
    }
  }

  return {
    assets,
    commentsJson,
    folderHandle: dirHandle,
    folderName: dirHandle.name || "Workspace",
    fonts,
    kind: "folder",
    manifestJson,
    rootVisualFiles,
    svgFilesByName,
  };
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

const writeBrowserFile = async (
  dirHandle: FileSystemDirectoryHandle,
  fileName: string,
  contents: string | Uint8Array
) => {
  const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  if (typeof contents === "string") {
    await writable.write(contents);
  } else {
    const copy = new Uint8Array(contents.byteLength);
    copy.set(contents);
    await writable.write(copy);
  }
  await writable.close();
};

const writeBrowserFolderBundle = async (
  dirHandle: FileSystemDirectoryHandle,
  bundle: FolderWorkspaceBundle
) => {
  await writeBrowserFile(
    dirHandle,
    PUNCH_WORKSPACE_FILE_NAME,
    bundle.manifestJson
  );

  for (const [fileName, svg] of bundle.frameSvgs) {
    await writeBrowserFile(dirHandle, fileName, svg);
  }

  if (bundle.pasteboardSvg) {
    await writeBrowserFile(
      dirHandle,
      PUNCH_PASTEBOARD_FILE_NAME,
      bundle.pasteboardSvg
    );
  }

  if (bundle.commentsJson) {
    await writeBrowserFile(
      dirHandle,
      WORKSPACE_COMMENTS_FILE_NAME,
      bundle.commentsJson
    );
  }

  if (bundle.assets.size > 0) {
    const assetsDir = await dirHandle.getDirectoryHandle("assets", {
      create: true,
    });
    for (const [relativePath, bytes] of bundle.assets) {
      const fileName = relativePath.replace(ASSETS_PREFIX_RE, "");
      await writeBrowserFile(assetsDir, fileName, bytes);
    }
  }

  if (bundle.fonts.size > 0) {
    const fontsDir = await dirHandle.getDirectoryHandle("fonts", {
      create: true,
    });
    for (const [relativePath, bytes] of bundle.fonts) {
      const fileName = relativePath.replace(FONTS_PREFIX_RE, "");
      await writeBrowserFile(fontsDir, fileName, bytes);
    }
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
