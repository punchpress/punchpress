import path from "node:path";
import type { DesktopOpenedItem } from "@punchpress/desktop-ipc";
import { createDocumentOpeningActions } from "./document-opening-actions.js";
import { getOpenableFileKind } from "./openable-files.js";

const DEFAULT_OPEN_FILE_BATCH_DELAY_MS = 40;

type OpenedFile = DesktopOpenedItem;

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
  openFileBatchDelayMs?: number;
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
  openFileBatchDelayMs = DEFAULT_OPEN_FILE_BATCH_DELAY_MS,
  reportOpenError = (message) => console.error(message),
}: CreateDocumentOpeningControllerOptions) => {
  const pendingOpenDocumentPaths = [...initialOpenDocumentPaths];
  const pendingOpenLinks = [...initialOpenLinks];
  const pendingOpenedDocuments: OpenedFile[] = [];
  let isFlushingPendingOpenDocumentPaths = false;
  let openFileBatchTimer: ReturnType<typeof setTimeout> | null = null;

  const clearOpenFileBatchTimer = () => {
    if (openFileBatchTimer !== null) {
      clearTimeout(openFileBatchTimer);
      openFileBatchTimer = null;
    }
  };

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

  const {
    clearRecentDocumentsFromMenu,
    openDocumentPathBatch,
    openLink,
    openRecentDocumentFromMenu,
  } = createDocumentOpeningActions({
    refreshRecentDocuments,
    reportOpenError,
    sendOpenedDocument,
  });

  const flushPendingOpenDocumentPaths = async () => {
    clearOpenFileBatchTimer();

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
        const batch = pendingOpenDocumentPaths.splice(0);

        try {
          await openDocumentPathBatch(batch);
        } catch (error) {
          console.error(
            `Failed to open documents (${batch.join(", ")})`,
            error
          );
        }
      }
    } finally {
      isFlushingPendingOpenDocumentPaths = false;
      flushPendingOpenedDocuments();
    }
  };

  const scheduleOpenFileBatchFlush = () => {
    clearOpenFileBatchTimer();

    if (openFileBatchDelayMs <= 0) {
      flushPendingOpenDocumentPaths().catch((error) => {
        console.error(error);
      });
      return;
    }

    openFileBatchTimer = setTimeout(() => {
      openFileBatchTimer = null;
      flushPendingOpenDocumentPaths().catch((error) => {
        console.error(error);
      });
    }, openFileBatchDelayMs);
  };

  const appendPendingPath = (filePath: string) => {
    const normalizedFilePath = normalizeOpenDocumentPath(filePath);

    if (!normalizedFilePath) {
      return false;
    }

    const existingIndex = pendingOpenDocumentPaths.indexOf(normalizedFilePath);

    if (existingIndex >= 0) {
      pendingOpenDocumentPaths.splice(existingIndex, 1);
    }

    pendingOpenDocumentPaths.push(normalizedFilePath);
    return true;
  };

  const enqueueOpenDocumentPath = (filePath: string) => {
    if (!appendPendingPath(filePath)) {
      return;
    }

    if (!isAppReady()) {
      return;
    }

    ensureMainWindow();
    focusMainWindow();
    scheduleOpenFileBatchFlush();
  };

  const enqueueOpenDocumentPaths = (filePaths: readonly string[]) => {
    let addedAny = false;

    for (const filePath of filePaths) {
      if (appendPendingPath(filePath)) {
        addedAny = true;
      }
    }

    if (!(addedAny && isAppReady())) {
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
    enqueueOpenDocumentPaths,
    enqueueOpenLink,
    flushPendingOpenDocumentPaths,
    flushPendingOpenedDocuments,
    notifyRecentDocumentsChanged,
    openRecentDocumentFromMenu,
  };
};
