import { readFile } from "node:fs/promises";
import path from "node:path";
import { DESKTOP_INVOKE_CHANNELS } from "@punchpress/desktop-ipc";
import { app, BrowserWindow, dialog } from "electron";
import {
  getOpenableFileKind,
  OPEN_DIALOG_EXTENSIONS,
  readImageAtPath,
  readMultiFileAtPaths,
} from "./openable-files.js";
import {
  clearRecentDocuments,
  getRecentDocuments,
  readRecentPreview,
  openRecentDocument,
  readDocumentAtPath,
  rememberRecentDocument,
} from "./recent-documents.js";
import { registerSaveAsHandlers } from "./save-as-files.js";
import { registerExportBatchHandler } from "./save-export-batch.js";
import { handleDesktopInvoke } from "./typed-ipc.js";
import {
  readWorkspaceFolderAtPath,
  writeWorkspaceFolderAtPath,
} from "./workspace-folders.js";
import { writeDocument } from "./write-document.js";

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
  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.documentOpen, async () => {
    const result = await dialog.showOpenDialog(getDialogWindow(), {
      filters: [
        {
          extensions: OPEN_DIALOG_EXTENSIONS,
          name: "Designs, SVG documents and images",
        },
      ],
      properties: ["openFile", "multiSelections"],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    if (result.filePaths.length > 1) {
      return readMultiFileAtPaths(result.filePaths);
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

  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.documentOpenFolder, async () => {
    const result = await dialog.showOpenDialog(getDialogWindow(), {
      properties: ["openDirectory"],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    const folderPath = result.filePaths[0];
    const openedFolder = await readWorkspaceFolderAtPath(folderPath);

    if (
      openedFolder.manifestJson !== null ||
      openedFolder.rootVisualFiles.length > 0
    ) {
      await rememberRecentDocument(folderPath);
      onRecentDocumentsChanged?.();
    }

    return openedFolder;
  });

  handleDesktopInvoke(DESKTOP_INVOKE_CHANNELS.documentOpenSvg, async () => {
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

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentOpenRecent,
    async (_event, filePath) => {
      const openedDocument = await openRecentDocument(filePath);
      onRecentDocumentsChanged?.();
      return openedDocument;
    }
  );

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentSave,
    async (_event, payload) => {
      const existingPath = normalizeFilePath(payload?.fileHandle);
      const targetPath =
        existingPath ||
        (await showSaveDialogForPath(
          payload.defaultFileName,
          [
            {
              extensions: ["svg"],
              name: "PunchPress SVG",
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

      await writeDocument(
        targetPath,
        typeof payload.contents === "string"
          ? payload.contents
          : payload.contents instanceof Uint8Array
            ? Buffer.from(
                payload.contents.buffer,
                payload.contents.byteOffset,
                payload.contents.byteLength
              )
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

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentSaveFolder,
    async (_event, payload) => {
      const existingFolderPath = normalizeFilePath(payload?.folderPath);
      let targetFolderPath = existingFolderPath;

      if (!targetFolderPath) {
        const result = await dialog.showSaveDialog(getDialogWindow(), {
          buttonLabel: "Save Folder",
          defaultPath: path.join(
            app.getPath("documents"),
            payload.defaultFolderName || "untitled-project"
          ),
          properties: ["createDirectory", "showOverwriteConfirmation"],
          title: "Save PunchPress Folder",
        });

        if (result.canceled || !result.filePath) {
          return {
            canceled: true,
            folderHandle: existingFolderPath,
            folderName: existingFolderPath
              ? path.basename(existingFolderPath)
              : null,
          };
        }

        targetFolderPath = result.filePath;
      }

      await writeWorkspaceFolderAtPath(targetFolderPath, payload.files);
      await rememberRecentDocument(targetFolderPath);
      onRecentDocumentsChanged?.();

      return {
        canceled: false,
        folderHandle: targetFolderPath,
        folderName: path.basename(targetFolderPath),
      };
    }
  );

  registerExportBatchHandler(getDialogWindow);
  registerSaveAsHandlers({
    onRecentDocumentsChanged,
    rememberRecentDocument,
    showSaveDialog: showSaveDialogForPath,
  });

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentGetRecentPreview,
    (_event, filePath) => readRecentPreview(filePath)
  );
  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentGetRecentDocuments,
    () => {
      return getRecentDocuments();
    }
  );

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentClearRecentDocuments,
    async () => {
      await clearRecentDocuments();
      onRecentDocumentsChanged?.();
    }
  );
};
