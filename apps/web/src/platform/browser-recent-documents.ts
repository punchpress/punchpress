import { get, set } from "idb-keyval";

const MAX_RECENT_DOCUMENTS = 2000;
const RECENT_DOCUMENTS_KEY = "punchpress:recent-documents";

export interface BrowserRecentDocumentRecord {
  fileHandle: FileSystemFileHandle;
  fileName: string;
  id: string;
  lastOpenedAt: string;
}

const createRecentDocumentId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const isBrowserRecentDocumentsSupported = () => {
  return (
    typeof window !== "undefined" &&
    "indexedDB" in window &&
    typeof FileSystemFileHandle !== "undefined"
  );
};

const isRecentDocumentRecord = (
  value: unknown
): value is BrowserRecentDocumentRecord => {
  if (!(value && typeof value === "object")) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    candidate.fileHandle instanceof FileSystemFileHandle &&
    typeof candidate.fileName === "string" &&
    candidate.fileName.length > 0 &&
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    typeof candidate.lastOpenedAt === "string" &&
    candidate.lastOpenedAt.length > 0
  );
};

const loadRecentDocumentRecords = async () => {
  if (!isBrowserRecentDocumentsSupported()) {
    return [];
  }

  const storedValue = await get<unknown>(RECENT_DOCUMENTS_KEY);

  if (!Array.isArray(storedValue)) {
    return [];
  }

  return storedValue
    .filter(isRecentDocumentRecord)
    .sort((left, right) => right.lastOpenedAt.localeCompare(left.lastOpenedAt))
    .slice(0, MAX_RECENT_DOCUMENTS);
};

const saveRecentDocumentRecords = async (
  recentDocuments: BrowserRecentDocumentRecord[]
) => {
  if (!isBrowserRecentDocumentsSupported()) {
    return;
  }

  await set(
    RECENT_DOCUMENTS_KEY,
    recentDocuments.slice(0, MAX_RECENT_DOCUMENTS)
  );
};

const dedupeRecentDocumentRecords = async (
  recentDocuments: BrowserRecentDocumentRecord[]
) => {
  const uniqueRecentDocuments: BrowserRecentDocumentRecord[] = [];

  for (const recentDocument of recentDocuments) {
    let isDuplicate = false;

    for (const uniqueRecentDocument of uniqueRecentDocuments) {
      try {
        if (
          await recentDocument.fileHandle.isSameEntry(
            uniqueRecentDocument.fileHandle
          )
        ) {
          isDuplicate = true;
          break;
        }
      } catch {
        continue;
      }
    }

    if (!isDuplicate) {
      uniqueRecentDocuments.push(recentDocument);
    }
  }

  return uniqueRecentDocuments.slice(0, MAX_RECENT_DOCUMENTS);
};

const getReadPermissionState = async (fileHandle: FileSystemFileHandle) => {
  try {
    return await fileHandle.queryPermission({ mode: "read" });
  } catch {
    return "denied";
  }
};

const getRetainedRecentDocumentRecords = async () => {
  const saved = await loadRecentDocumentRecords();
  const normalizedRecentDocuments = await dedupeRecentDocumentRecords(
    saved.slice(0, 10)
  );
  const readPermissionStates = await Promise.all(
    normalizedRecentDocuments.map((recentDocument) => {
      return getReadPermissionState(recentDocument.fileHandle);
    })
  );
  const retainedRecentDocuments = normalizedRecentDocuments
    .filter((_, index) => readPermissionStates[index] !== "denied")
    .concat(saved.slice(10));

  const shouldPersistNormalizedRecentDocuments =
    retainedRecentDocuments.length !== saved.length ||
    retainedRecentDocuments.some((recentDocument, index) => {
      return saved[index]?.id !== recentDocument.id;
    });

  if (shouldPersistNormalizedRecentDocuments) {
    await saveRecentDocumentRecords(retainedRecentDocuments);
  }

  return retainedRecentDocuments;
};

export const rememberBrowserRecentDocument = async (
  fileHandle: FileSystemFileHandle
) => {
  if (!isBrowserRecentDocumentsSupported()) {
    return [];
  }

  const previous = await loadRecentDocumentRecords();
  const sameFile = await Promise.all(
    previous.map((entry, index) => {
      if (index >= 10 && entry.fileName !== fileHandle.name) return false;
      return fileHandle.isSameEntry(entry.fileHandle).catch(() => false);
    })
  );
  const nextRecentDocuments = [
    {
      fileHandle,
      fileName: fileHandle.name || "document.svg",
      id: createRecentDocumentId(),
      lastOpenedAt: new Date().toISOString(),
    },
    ...previous.filter((_, index) => !sameFile[index]),
  ].slice(0, MAX_RECENT_DOCUMENTS);

  await saveRecentDocumentRecords(nextRecentDocuments);
  return nextRecentDocuments;
};

export const getBrowserRecentDocuments = () => {
  return getRetainedRecentDocumentRecords();
};

export const clearBrowserRecentDocuments = async () => {
  await saveRecentDocumentRecords([]);
  return [];
};

export const openBrowserRecentDocument = async (
  fileHandle: FileSystemFileHandle,
  fileName: string
) => {
  const permissionState = await getReadPermissionState(fileHandle);
  if (permissionState === "denied") {
    return null;
  }

  if (permissionState !== "granted") {
    const requestedPermission = await fileHandle.requestPermission({
      mode: "read",
    });

    if (requestedPermission !== "granted") {
      return null;
    }
  }

  const file = await fileHandle.getFile();
  const openedDocument = {
    contents:
      typeof file.arrayBuffer === "function"
        ? await file.arrayBuffer()
        : await file.text(),
    fileHandle,
    fileName: fileName || fileHandle.name || "document.svg",
  };
  await rememberBrowserRecentDocument(fileHandle);
  return openedDocument;
};
