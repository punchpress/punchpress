import {
  clearBrowserRecentDocuments,
  getBrowserRecentDocuments,
  openBrowserRecentDocument,
} from "./browser-recent-documents";
import type { PunchRecentDocument } from "./web-document-files-types";
import { normalizeDesktopDocument } from "./web-document-normalization";

const getDesktopDocumentFiles = () => {
  return window.electron?.documentFiles || null;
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
