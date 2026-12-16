import { openAsBlob } from "node:fs";
import {
  access,
  lstat,
  mkdir,
  readdir,
  readFile,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import type {
  DesktopDocumentFileResult,
  DesktopOpenedFolderResult,
  DesktopRecentDocument,
} from "@punchpress/desktop-ipc";
import { readDesignPreview } from "@punchpress/desktop-ipc/design-preview";
import { app } from "electron";
import {
  readSiblingAssets,
  readSiblingProjectFonts,
  readWorkspaceFolderAtPath,
} from "./workspace-folders.js";

const MAX_RECENT_DOCUMENTS = 2000;
const RECENT_DOCUMENTS_FILE_NAME = "recent-documents.json";

let cachedRecentDocuments: DesktopRecentDocument[] | null = null;

const getRecentDocumentsStoragePath = () => {
  return path.join(app.getPath("userData"), RECENT_DOCUMENTS_FILE_NAME);
};

const isRecentDocument = (value: unknown): value is DesktopRecentDocument => {
  if (!(value && typeof value === "object")) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.filePath === "string" &&
    candidate.filePath.length > 0 &&
    typeof candidate.fileName === "string" &&
    candidate.fileName.length > 0 &&
    typeof candidate.lastOpenedAt === "string" &&
    candidate.lastOpenedAt.length > 0
  );
};

const normalizeRecentDocuments = (value: unknown) => {
  if (!Array.isArray(value)) {
    return [];
  }

  const uniqueDocuments = new Map<string, DesktopRecentDocument>();

  for (const entry of value) {
    if (!isRecentDocument(entry)) {
      continue;
    }

    const filePath = path.resolve(entry.filePath);
    const currentEntry = uniqueDocuments.get(filePath);

    if (currentEntry && currentEntry.lastOpenedAt >= entry.lastOpenedAt) {
      continue;
    }

    uniqueDocuments.set(filePath, {
      fileName: entry.fileName || path.basename(filePath),
      filePath,
      lastOpenedAt: entry.lastOpenedAt,
    });
  }

  return [...uniqueDocuments.values()]
    .sort((left, right) => right.lastOpenedAt.localeCompare(left.lastOpenedAt))
    .slice(0, MAX_RECENT_DOCUMENTS);
};

const syncSystemRecentDocuments = (
  recentDocuments: DesktopRecentDocument[]
) => {
  app.clearRecentDocuments();

  for (const recentDocument of recentDocuments.slice(0, 10)) {
    app.addRecentDocument(recentDocument.filePath);
  }
};

const writeRecentDocuments = async (
  recentDocuments: DesktopRecentDocument[]
) => {
  cachedRecentDocuments = recentDocuments;
  await mkdir(path.dirname(getRecentDocumentsStoragePath()), {
    recursive: true,
  });
  await writeFile(
    getRecentDocumentsStoragePath(),
    JSON.stringify(recentDocuments, null, 2),
    "utf8"
  );
  syncSystemRecentDocuments(recentDocuments);
};

const isFileAvailable = async (filePath: string) => {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
};

const loadRecentDocuments = async () => {
  if (cachedRecentDocuments) {
    return cachedRecentDocuments;
  }

  try {
    const storedValue = await readFile(getRecentDocumentsStoragePath(), "utf8");
    cachedRecentDocuments = normalizeRecentDocuments(JSON.parse(storedValue));
  } catch (error) {
    const systemError = error as NodeJS.ErrnoException;

    if (systemError.code && systemError.code !== "ENOENT") {
      throw error;
    }

    cachedRecentDocuments = [];
  }

  syncSystemRecentDocuments(cachedRecentDocuments);
  return cachedRecentDocuments;
};

const removeUnavailableRecentDocuments = async (
  recentDocuments: DesktopRecentDocument[]
) => {
  const availability = await Promise.all(
    recentDocuments.slice(0, 10).map((recentDocument) => {
      return isFileAvailable(recentDocument.filePath);
    })
  );

  return recentDocuments.filter(
    (_, index) => index >= 10 || availability[index]
  );
};

export const getRecentDocuments = async () => {
  const recentDocuments = await loadRecentDocuments();
  const availableRecentDocuments =
    await removeUnavailableRecentDocuments(recentDocuments);

  if (availableRecentDocuments.length !== recentDocuments.length) {
    await writeRecentDocuments(availableRecentDocuments);
    return availableRecentDocuments;
  }

  return availableRecentDocuments;
};

export const readRecentPreview = async (filePath: string) => {
  const recent = await loadRecentDocuments();
  if (!recent.some((entry) => entry.filePath === filePath)) return null;
  try {
    let target = filePath;
    if ((await lstat(target)).isDirectory()) {
      const entries = await readdir(target, { withFileTypes: true });
      const first = entries.find(
        (entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".svg")
      );
      if (!first) return null;
      target = path.join(target, first.name);
    }
    const info = await lstat(target);
    if (info.isFile() && target.toLowerCase().endsWith(".design"))
      return await readDesignPreview(await openAsBlob(target));
    if (
      !info.isFile() ||
      !target.toLowerCase().endsWith(".svg") ||
      info.size > 32 * 1024 * 1024
    )
      return null;
    const data = await readFile(target);
    return data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength
    ) as ArrayBuffer;
  } catch {
    return null;
  }
};

export const clearRecentDocuments = async () => {
  await writeRecentDocuments([]);
  return [];
};

const isMissingFileError = (error: unknown) => {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  return code === "ENOENT" || code === "ENOTDIR";
};

export const readDocumentAtPath = async (
  filePath: string
): Promise<DesktopDocumentFileResult | DesktopOpenedFolderResult> => {
  const fileStat = await stat(filePath);

  if (fileStat.isDirectory()) {
    return readWorkspaceFolderAtPath(filePath);
  }

  const contents = await readFile(filePath);
  const arrayBuffer = contents.buffer.slice(
    contents.byteOffset,
    contents.byteOffset + contents.byteLength
  ) as ArrayBuffer;

  if (filePath.toLowerCase().endsWith(".design")) {
    return {
      contents: arrayBuffer,
      fileHandle: filePath,
      fileName: path.basename(filePath),
    };
  }

  const directory = path.dirname(filePath);
  const [assets, projectFonts] = await Promise.all([
    readSiblingAssets(directory),
    readSiblingProjectFonts(directory),
  ]);

  return {
    ...(Object.keys(assets).length > 0 ? { assets } : {}),
    contents: arrayBuffer,
    fileHandle: filePath,
    fileName: path.basename(filePath),
    ...(projectFonts.length > 0 ? { projectFonts } : {}),
  };
};

export const rememberRecentDocument = async (filePath: string) => {
  const resolvedFilePath = path.resolve(filePath);
  const recentDocuments = await loadRecentDocuments();
  const nextRecentDocuments = [
    {
      fileName: path.basename(resolvedFilePath),
      filePath: resolvedFilePath,
      lastOpenedAt: new Date().toISOString(),
    },
    ...recentDocuments.filter((entry) => entry.filePath !== resolvedFilePath),
  ].slice(0, MAX_RECENT_DOCUMENTS);

  await writeRecentDocuments(nextRecentDocuments);
  return nextRecentDocuments;
};

export const openDocumentAtPath = async (filePath: string) => {
  const resolvedFilePath = path.resolve(filePath);

  try {
    const openedDocument = await readDocumentAtPath(resolvedFilePath);
    await rememberRecentDocument(resolvedFilePath);
    return openedDocument;
  } catch (error) {
    if (isMissingFileError(error)) {
      return null;
    }

    throw error;
  }
};

export const openRecentDocument = async (filePath: string) => {
  const resolvedFilePath = path.resolve(filePath);

  try {
    const openedDocument = await readDocumentAtPath(resolvedFilePath);
    await rememberRecentDocument(resolvedFilePath);
    return openedDocument;
  } catch (error) {
    if (isMissingFileError(error)) {
      const recentDocuments = await loadRecentDocuments();
      await writeRecentDocuments(
        recentDocuments.filter((entry) => entry.filePath !== resolvedFilePath)
      );
      return null;
    }

    throw error;
  }
};
