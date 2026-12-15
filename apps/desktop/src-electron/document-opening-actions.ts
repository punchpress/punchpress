import type { DesktopOpenedItem } from "@punchpress/desktop-ipc";
import {
  fetchOpenLinkImage,
  parseOpenLink,
  type ValidatedOpenLinkPath,
  validateOpenLinkPaths,
} from "./open-links.js";
import {
  getOpenableFileKind,
  readImageAtPath,
  readMultiFileAtPaths,
} from "./openable-files.js";
import {
  clearRecentDocuments,
  openDocumentAtPath,
  openRecentDocument,
} from "./recent-documents.js";

interface DocumentOpeningActionDeps {
  refreshRecentDocuments: () => Promise<void>;
  reportOpenError: (message: string) => void;
  sendOpenedDocument: (openedDocument: DesktopOpenedItem) => void;
}

export const createDocumentOpeningActions = ({
  refreshRecentDocuments,
  reportOpenError,
  sendOpenedDocument,
}: DocumentOpeningActionDeps) => {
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

  const openDocumentPathBatch = async (filePaths: readonly string[]) => {
    if (filePaths.length === 0) {
      return;
    }

    if (filePaths.some((file) => file.toLowerCase().endsWith(".design"))) {
      for (const file of filePaths) await openDocumentFromPath(file);
      return;
    }
    if (filePaths.length === 1) {
      await openDocumentFromPath(filePaths[0]);
      return;
    }

    const multiFilePayload = await readMultiFileAtPaths(filePaths);
    if (multiFilePayload.files.length === 0) {
      return;
    }

    if (multiFilePayload.files.length === 1) {
      await openDocumentFromPath(filePaths[0]);
      return;
    }

    sendOpenedDocument(multiFilePayload);
  };

  const openValidatedLinkEntries = async (
    entries: readonly ValidatedOpenLinkPath[]
  ) => {
    if (entries.length === 1) {
      await openDocumentFromPath(entries[0].path);
      return;
    }

    const directoryEntries = entries.filter(
      (entry) => entry.kind === "directory"
    );
    const visualEntries = entries.filter((entry) => entry.kind !== "directory");

    for (const directoryEntry of directoryEntries) {
      await openDocumentFromPath(directoryEntry.path);
    }

    if (visualEntries.length === 1) {
      await openDocumentFromPath(visualEntries[0].path);
      return;
    }

    if (visualEntries.length > 1) {
      await openDocumentPathBatch(visualEntries.map((entry) => entry.path));
    }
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

    if (request.kind === "paths") {
      const validation = await validateOpenLinkPaths(request.paths);

      if (!validation.ok) {
        reportOpenError(validation.error);
        return;
      }

      try {
        await openValidatedLinkEntries(validation.entries);
      } catch (error) {
        reportOpenError(
          error instanceof Error
            ? error.message
            : "The linked path could not be opened."
        );
      }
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

  return {
    clearRecentDocumentsFromMenu,
    openDocumentPathBatch,
    openLink,
    openRecentDocumentFromMenu,
  };
};
