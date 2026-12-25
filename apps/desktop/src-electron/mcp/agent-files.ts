import { mkdir, open, readFile, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { DESKTOP_INVOKE_CHANNELS } from "@punchpress/desktop-ipc";
import type { openDocumentAtPath } from "../recent-documents.js";
import { handleDesktopInvoke } from "../typed-ipc.js";

const MAX_IMAGE_BYTES = 64 * 1024 * 1024;

export const registerAgentFileHandlers = ({
  onRecentDocumentsChanged,
  openDocument,
}: {
  onRecentDocumentsChanged: () => void;
  openDocument: typeof openDocumentAtPath;
}) => {
  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.agentOpenDocument,
    async (_event, { blank, openPaths, path: requestedPath }) => {
      const filePath = resolveAbsolute(requestedPath);

      if (path.extname(filePath).toLowerCase() !== ".design") {
        throw new Error(`Documents are .design files, got ${filePath}.`);
      }

      const openPath = await findSameFile(filePath, openPaths);

      if (blank) {
        if (openPath) throw new Error(alreadyExists(openPath));
        await createFile(filePath, blank);
      } else if (openPath) {
        return { kind: "already-open", path: openPath };
      }

      const document = await openDocument(filePath);

      if (!document) {
        throw new Error(
          `No file at ${filePath}. Pass create: true to start a new one.`
        );
      }
      if (document.kind === "folder") {
        throw new Error(`${filePath} is a folder.`);
      }

      onRecentDocumentsChanged();
      return { document, kind: "read" };
    }
  );

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.agentReadImage,
    async (_event, requestedPath) => {
      const filePath = resolveAbsolute(requestedPath);
      const file = await stat(filePath).catch((error) => {
        throw isMissing(error) ? new Error(`No file at ${filePath}.`) : error;
      });

      if (!file.isFile()) throw new Error(`${filePath} is not a file.`);
      if (file.size > MAX_IMAGE_BYTES) {
        throw new Error(
          `${filePath} is over ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`
        );
      }

      return readFile(filePath);
    }
  );
};

const resolveAbsolute = (requestedPath: string) => {
  if (!path.isAbsolute(requestedPath)) {
    throw new Error(`Use an absolute path, got ${requestedPath}.`);
  }
  return path.resolve(requestedPath);
};

const createFile = async (filePath: string, contents: Uint8Array) => {
  await mkdir(path.dirname(filePath), { recursive: true });
  const file = await open(filePath, "wx").catch((error) => {
    throw error.code === "EEXIST" ? new Error(alreadyExists(filePath)) : error;
  });

  try {
    await file.writeFile(contents);
  } catch (error) {
    await unlink(filePath).catch(() => undefined);
    throw error;
  } finally {
    await file.close();
  }
};

const alreadyExists = (filePath: string) =>
  `${filePath} already exists. Leave out create to open it, or choose another path.`;

// WARNING: macOS reaches one file by many paths (/tmp and /private/tmp, any letter case). Comparing text alone opens it twice, and the last save wins (2026-12).
const findSameFile = async (filePath: string, openPaths: readonly string[]) => {
  const target = await stat(filePath).catch(() => null);

  for (const openPath of openPaths) {
    if (openPath === filePath) return openPath;
    const candidate = target && (await stat(openPath).catch(() => null));
    if (
      candidate &&
      candidate.ino === target.ino &&
      candidate.dev === target.dev
    ) {
      return openPath;
    }
  }

  return null;
};

const isMissing = (error: NodeJS.ErrnoException) =>
  error.code === "ENOENT" || error.code === "ENOTDIR";
