import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { app, BrowserWindow, dialog, ipcMain } from "electron";
import {
  getOpenableFileKind,
  OPEN_DIALOG_EXTENSIONS,
  readImageAtPath,
} from "./openable-files.js";
import {
  clearRecentDocuments,
  getRecentDocuments,
  openRecentDocument,
  readDocumentAtPath,
  rememberRecentDocument,
} from "./recent-documents.js";

const OPEN_DOCUMENT_CHANNEL = "document:open";
const OPEN_SVG_CHANNEL = "document:open-svg";
const OPEN_RECENT_DOCUMENT_CHANNEL = "document:open-recent";
const SAVE_DOCUMENT_CHANNEL = "document:save";
const SAVE_SVG_CHANNEL = "document:save-svg";
const SAVE_PNG_CHANNEL = "document:save-png";
const GET_RECENT_DOCUMENTS_CHANNEL = "document:get-recent-documents";
const CLEAR_RECENT_DOCUMENTS_CHANNEL = "document:clear-recent-documents";

const getDialogWindow = () => {
  return BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
};

const normalizeFilePath = (value: unknown) => {
  return typeof value === "string" && value.length > 0 ? value : null;
};

const resolveDefaultSavePath = (
  defaultFileName: string,
  directoryPath?: string | null
) => {
  const baseDirectory = normalizeFilePath(directoryPath);

  if (baseDirectory) {
    return path.join(path.dirname(baseDirectory), defaultFileName);
  }

  return path.join(app.getPath("documents"), defaultFileName);
};

const showSaveDialogForPath = async (
  defaultFileName: string,
  filters: Array<{ extensions: string[]; name: string }>,
  directoryPath?: string | null
) => {
  const result = await dialog.showSaveDialog(getDialogWindow(), {
    defaultPath: resolveDefaultSavePath(defaultFileName, directoryPath),
    filters,
  });

  return result.canceled ? null : normalizeFilePath(result.filePath);
};

export const registerDocumentFileHandlers = ({
  onRecentDocumentsChanged,
}: {
  onRecentDocumentsChanged?: () => void;
} = {}) => {
  ipcMain.handle(OPEN_DOCUMENT_CHANNEL, async () => {
    const result = await dialog.showOpenDialog(getDialogWindow(), {
      filters: [
        {
          extensions: OPEN_DIALOG_EXTENSIONS,
          name: "PunchPress documents and images",
        },
      ],
      properties: ["openFile"],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const filePath = result.filePaths[0];

    if (getOpenableFileKind(filePath) === "image") {
      return readImageAtPath(filePath);
    }
    const openedDocument = await readDocumentAtPath(filePath);

    await rememberRecentDocument(filePath);
    onRecentDocumentsChanged?.();

    return openedDocument;
  });

  ipcMain.handle(OPEN_SVG_CHANNEL, async () => {
    const result = await dialog.showOpenDialog(getDialogWindow(), {
      filters: [
        {
          extensions: ["svg"],
          name: "SVG artwork",
        },
      ],
      properties: ["openFile"],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const filePath = result.filePaths[0];

    return {
      contents: await readFile(filePath, "utf8"),
      fileHandle: filePath,
      fileName: path.basename(filePath),
    };
  });

  ipcMain.handle(OPEN_RECENT_DOCUMENT_CHANNEL, async (_event, filePath) => {
    const openedDocument = await openRecentDocument(filePath);
    onRecentDocumentsChanged?.();
    return openedDocument;
  });

  ipcMain.handle(
    SAVE_DOCUMENT_CHANNEL,
    async (
      _event,
      payload: {
        contents: ArrayBuffer | string | Uint8Array;
        defaultFileName: string;
        directoryPath?: string | null;
        fileHandle?: string | null;
      }
    ) => {
      const existingPath = normalizeFilePath(payload?.fileHandle);
      const targetPath =
        existingPath ||
        (await showSaveDialogForPath(
          payload.defaultFileName,
          [
            {
              extensions: ["punch"],
              name: "PunchPress documents",
            },
          ],
          payload?.directoryPath
        ));

      if (!targetPath) {
        return {
          canceled: true,
          fileHandle: existingPath,
          fileName: existingPath ? path.basename(existingPath) : null,
        };
      }

      await writeFile(
        targetPath,
        typeof payload.contents === "string"
          ? payload.contents
          : Buffer.from(payload.contents)
      );
      await rememberRecentDocument(targetPath);
      onRecentDocumentsChanged?.();

      return {
        canceled: false,
        fileHandle: targetPath,
        fileName: path.basename(targetPath),
      };
    }
  );

  ipcMain.handle(
    SAVE_SVG_CHANNEL,
    async (
      _event,
      payload: {
        contents: string;
        defaultFileName: string;
      }
    ) => {
      const targetPath = await showSaveDialogForPath(payload.defaultFileName, [
        {
          extensions: ["svg"],
          name: "SVG exports",
        },
      ]);

      if (!targetPath) {
        return {
          canceled: true,
          fileHandle: null,
          fileName: null,
        };
      }

      await writeFile(targetPath, payload.contents, "utf8");

      return {
        canceled: false,
        fileHandle: targetPath,
        fileName: path.basename(targetPath),
      };
    }
  );

  ipcMain.handle(
    SAVE_PNG_CHANNEL,
    async (
      _event,
      payload: {
        contents: ArrayBuffer | Uint8Array;
        defaultFileName: string;
      }
    ) => {
      const targetPath = await showSaveDialogForPath(payload.defaultFileName, [
        {
          extensions: ["png"],
          name: "PNG exports",
        },
      ]);

      if (!targetPath) {
        return {
          canceled: true,
          fileHandle: null,
          fileName: null,
        };
      }

      await writeFile(targetPath, Buffer.from(payload.contents));

      return {
        canceled: false,
        fileHandle: targetPath,
        fileName: path.basename(targetPath),
      };
    }
  );

  ipcMain.handle(GET_RECENT_DOCUMENTS_CHANNEL, () => {
    return getRecentDocuments();
  });

  ipcMain.handle(CLEAR_RECENT_DOCUMENTS_CHANNEL, async () => {
    await clearRecentDocuments();
    onRecentDocumentsChanged?.();
  });
};
