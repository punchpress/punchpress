import {
  type FolderWorkspaceBundle,
  type OpenedFolderFontFile,
  type OpenedFolderVisualFile,
  WORKSPACE_COMMENTS_FILE_NAME,
} from "@punchpress/engine";
import {
  PUNCH_PASTEBOARD_FILE_NAME,
  PUNCH_WORKSPACE_FILE_NAME,
} from "@punchpress/punch-schema";
import type { OpenedFolderWorkspace } from "./web-folder-workspace";

interface IterableDirectoryHandle extends FileSystemDirectoryHandle {
  entries: () => AsyncIterableIterator<
    [string, FileSystemDirectoryHandle | FileSystemFileHandle]
  >;
}

const ASSETS_PREFIX_RE = /^assets\//;
const FONTS_PREFIX_RE = /^fonts\//;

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

export const readBrowserFolder = async (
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

export const writeBrowserFolderBundle = async (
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
