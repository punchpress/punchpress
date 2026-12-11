import path from "node:path";
import { fetchOpenLinkImage, parseOpenLink } from "./open-links.js";
import {
  type DesktopOpenedImage,
  getOpenableFileKind,
  readImageAtPath,
} from "./openable-files.js";
import {
  clearRecentDocuments,
  type DesktopOpenedDocument,
  openDocumentAtPath,
  openRecentDocument,
} from "./recent-documents.js";

import type { DesktopOpenedFolderPayload } from "./workspace-folders.js";

type OpenedFile =
  | DesktopOpenedDocument
  | DesktopOpenedFolderPayload
  | DesktopOpenedImage;

interface CreateDocumentOpeningControllerOptions {
  emitOpenedDocument: (openedDocument: OpenedFile) => void;
  emitRecentDocumentsChanged: () => void;
  ensureMainWindow: () => void;
  focusMainWindow: () => void;
  initialOpenDocumentPaths?: string[];
  initialOpenLinks?: string[];
  installApplicationMenu: () => Promise<void>;
  isAppReady: () => boolean;
  isRendererReady: () => boolean;
  reportOpenError?: (message: string) => void;
}

const normalizeOpenDocumentPath = (value: unknown) => {
  if (typeof value !== "string") {
    return null;
  }

  const trimmedValue = value.trim();

  if (trimmedValue.length === 0 || trimmedValue.startsWith("-")) {
    return null;
  }

  const resolvedFilePath = path.resolve(trimmedValue);

  return getOpenableFileKind(resolvedFilePath) ? resolvedFilePath : null;
};

export const extractOpenDocumentPathsFromArgv = (argv: string[]) => {
  const filePaths = argv
    .map(normalizeOpenDocumentPath)
    .filter((filePath): filePath is string => Boolean(filePath));

  return [...new Set(filePaths)];
};

export const createDocumentOpeningController = ({
  emitOpenedDocument,
  emitRecentDocumentsChanged,
  ensureMainWindow,
  focusMainWindow,
  installApplicationMenu,
  initialOpenDocumentPaths = [],
  initialOpenLinks = [],
  isAppReady,
  isRendererReady,
  reportOpenError = (message) => console.error(message),
}: CreateDocumentOpeningControllerOptions) => {
  const pendingOpenDocumentPaths = [...initialOpenDocumentPaths];
  const pendingOpenLinks = [...initialOpenLinks];
  const pendingOpenedDocuments: OpenedFile[] = [];
  let isFlushingPendingOpenDocumentPaths = false;

  const sendOpenedDocument = (openedDocument: OpenedFile) => {
    if (!isRendererReady()) {
      pendingOpenedDocuments.push(openedDocument);
      return;
    }

    emitOpenedDocument(openedDocument);
  };

  const notifyRecentDocumentsChanged = () => {
    if (!isRendererReady()) {
      return;
    }

    emitRecentDocumentsChanged();
  };

  const refreshRecentDocuments = async () => {
    await installApplicationMenu();
    notifyRecentDocumentsChanged();
  };

  const flushPendingOpenedDocuments = () => {
    if (!isRendererReady()) {
      return;
    }

    const openedDocumentsToSend = pendingOpenedDocuments.splice(0);

    for (const openedDocument of openedDocumentsToSend) {
      emitOpenedDocument(openedDocument);
    }
  };

  const openDocumentFromPath = async (filePath: string) => {
    if (getOpenableFileKind(filePath) === "image") {
      sendOpenedDocument(await readImageAtPath(filePath));
      return;
    }

    const openedDocument = await openDocumentAtPath(filePath);

    await refreshRecentDocuments();

    if (!openedDocument) {
      return;
    }

    sendOpenedDocument(openedDocument);
  };

  const openRecentDocumentFromMenu = async (filePath: string) => {
    const openedDocument = await openRecentDocument(filePath);

    await refreshRecentDocuments();

    if (!openedDocument) {
      return;
    }

    sendOpenedDocument(openedDocument);
  };

  const clearRecentDocumentsFromMenu = async () => {
    await clearRecentDocuments();
    await refreshRecentDocuments();
  };

  const openLink = async (link: string) => {
    const request = parseOpenLink(link);

    if (!request) {
      reportOpenError("This PunchPress link can't be opened.");
      return;
    }

    try {
      sendOpenedDocument(await fetchOpenLinkImage(request));
    } catch (error) {
      reportOpenError(
        error instanceof Error
          ? error.message
          : "The image could not be opened."
      );
    }
  };

  const flushPendingOpenDocumentPaths = async () => {
    if (
      !isAppReady() ||
      isFlushingPendingOpenDocumentPaths ||
      (pendingOpenDocumentPaths.length === 0 && pendingOpenLinks.length === 0)
    ) {
      return;
    }

    isFlushingPendingOpenDocumentPaths = true;

    try {
      for (const link of pendingOpenLinks.splice(0)) {
        await openLink(link);
      }

      while (pendingOpenDocumentPaths.length > 0) {
        const filePath = pendingOpenDocumentPaths.shift();

        if (!filePath) {
          continue;
        }

        try {
          await openDocumentFromPath(filePath);
        } catch (error) {
          console.error(`Failed to open document at ${filePath}`, error);
        }
      }
    } finally {
      isFlushingPendingOpenDocumentPaths = false;
      flushPendingOpenedDocuments();
    }
  };

  const enqueueOpenDocumentPath = (filePath: string) => {
    const normalizedFilePath = normalizeOpenDocumentPath(filePath);

    if (!normalizedFilePath) {
      return;
    }

    const existingIndex = pendingOpenDocumentPaths.indexOf(normalizedFilePath);

    if (existingIndex >= 0) {
      pendingOpenDocumentPaths.splice(existingIndex, 1);
    }

    pendingOpenDocumentPaths.push(normalizedFilePath);

    if (!isAppReady()) {
      return;
    }

    ensureMainWindow();
    focusMainWindow();
    flushPendingOpenDocumentPaths().catch((error) => {
      console.error(error);
    });
  };

  const enqueueOpenLink = (link: string) => {
    pendingOpenLinks.push(link);

    if (!isAppReady()) {
      return;
    }

    ensureMainWindow();
    focusMainWindow();
    flushPendingOpenDocumentPaths().catch((error) => {
      console.error(error);
    });
  };

  return {
    clearRecentDocumentsFromMenu,
    enqueueOpenDocumentPath,
    enqueueOpenLink,
    flushPendingOpenDocumentPaths,
    flushPendingOpenedDocuments,
    notifyRecentDocumentsChanged,
    openRecentDocumentFromMenu,
  };
};
