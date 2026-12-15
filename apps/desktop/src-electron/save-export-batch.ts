import { writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DESKTOP_INVOKE_CHANNELS,
  type DesktopExportBatchFile,
} from "@punchpress/desktop-ipc";
import { type BrowserWindow, dialog } from "electron";
import { handleDesktopInvoke } from "./typed-ipc.js";

const INVALID_FILE_NAME_CHARS = /[/\\:<>|?*"]/;
const WINDOWS_DEVICE_NAME =
  /^(?:aux|con|nul|prn|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i;

const isSafeFileName = (fileName: unknown): fileName is string =>
  typeof fileName === "string" &&
  fileName.length > 0 &&
  !fileName.endsWith(".") &&
  !fileName.endsWith(" ") &&
  !fileName.includes("\0") &&
  !INVALID_FILE_NAME_CHARS.test(fileName) &&
  !WINDOWS_DEVICE_NAME.test(fileName);

const writeExportFile = async (
  directory: string,
  { contents, fileName }: DesktopExportBatchFile
) => {
  const extension = path.extname(fileName);
  const baseName = path.basename(fileName, extension);
  const bytes = Buffer.from(contents);
  let candidate = fileName;

  for (let version = 2; ; version += 1) {
    try {
      await writeFile(path.join(directory, candidate), bytes, { flag: "wx" });
      return;
    } catch (error) {
      if (!(
        error instanceof Error &&
        "code" in error &&
        error.code === "EEXIST"
      )) {
        throw error;
      }
      candidate = `${baseName} (${version})${extension}`;
    }
  }
};

export const registerExportBatchHandler = (
  getDialogWindow: () => BrowserWindow
) => {
  const approvedDirectories = new Set<string>();

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentChooseExportDirectory,
    async (_event, fileNames) => {
      if (
        !Array.isArray(fileNames) ||
        fileNames.length === 0 ||
        fileNames.some((fileName) => !isSafeFileName(fileName))
      ) {
        throw new Error("Invalid export files.");
      }

      const result = await dialog.showOpenDialog(getDialogWindow(), {
        buttonLabel: "Export",
        properties: ["openDirectory", "createDirectory"],
        title: "Choose Export Folder",
      });
      const [directory] = result.filePaths;
      if (result.canceled || !directory) {
        return null;
      }

      approvedDirectories.add(directory);
      return directory;
    }
  );

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentWriteExportBatch,
    async (_event, payload) => {
      const files = payload?.files;
      if (
        !Array.isArray(files) ||
        files.length === 0 ||
        files.some(
          (file) =>
            !isSafeFileName(file?.fileName) ||
            !(file.contents instanceof ArrayBuffer)
        )
      ) {
        throw new Error("Invalid export files.");
      }

      if (!approvedDirectories.delete(payload.directory)) {
        throw new Error("Choose an export folder before writing.");
      }

      await Promise.all(
        files.map((file) => writeExportFile(payload.directory, file))
      );
      return true;
    }
  );
};
