import { writeFile } from "node:fs/promises";
import path from "node:path";
import { ipcMain } from "electron";

// Save As and Export: the dialog lists every format the caller offers, the
// renderer encodes whichever the user picked, then writes it here. Only a
// path this dialog returned can be written, and only once.
const CHOOSE_SAVE_PATH_CHANNEL = "document:choose-save-path";
const WRITE_SAVED_FILE_CHANNEL = "document:write-saved-file";

const SAVE_FORMATS = {
  jpg: { extensions: ["jpg", "jpeg"], name: "JPEG image" },
  png: { extensions: ["png"], name: "PNG image" },
  punch: { extensions: ["punch"], name: "PunchPress document" },
  svg: { extensions: ["svg"], name: "SVG" },
} as const;

type SaveFormat = keyof typeof SAVE_FORMATS;

interface SaveAsDependencies {
  onRecentDocumentsChanged?: () => void;
  rememberRecentDocument: (filePath: string) => Promise<void> | void;
  showSaveDialog: (
    defaultFileName: string,
    filters: Array<{ extensions: string[]; name: string }>,
    directoryPath?: string | null
  ) => Promise<string | null>;
}

export const registerSaveAsHandlers = ({
  onRecentDocumentsChanged,
  rememberRecentDocument,
  showSaveDialog,
}: SaveAsDependencies) => {
  const approvedPaths = new Set<string>();

  ipcMain.handle(
    CHOOSE_SAVE_PATH_CHANNEL,
    async (
      _event,
      payload: {
        defaultBaseName: string;
        directoryPath?: string | null;
        formats: SaveFormat[];
      }
    ) => {
      const formats = payload.formats.filter((format) =>
        Object.hasOwn(SAVE_FORMATS, format)
      );

      if (formats.length === 0) {
        throw new Error("No save formats offered.");
      }

      const chosenPath = await showSaveDialog(
        `${payload.defaultBaseName}.${SAVE_FORMATS[formats[0]].extensions[0]}`,
        formats.map((format) => ({
          extensions: [...SAVE_FORMATS[format].extensions],
          name: SAVE_FORMATS[format].name,
        })),
        payload.directoryPath
      );

      if (!chosenPath) {
        return null;
      }

      const { filePath, format } = resolveFormat(chosenPath, formats);
      approvedPaths.add(filePath);

      return { fileName: path.basename(filePath), filePath, format };
    }
  );

  ipcMain.handle(
    WRITE_SAVED_FILE_CHANNEL,
    async (
      _event,
      payload: { contents: ArrayBuffer | Uint8Array | string; filePath: string }
    ) => {
      if (!approvedPaths.delete(payload.filePath)) {
        throw new Error("Choose where to save before writing.");
      }

      await writeFile(
        payload.filePath,
        typeof payload.contents === "string"
          ? payload.contents
          : Buffer.from(payload.contents)
      );

      if (getFormat(payload.filePath) === "punch") {
        await rememberRecentDocument(payload.filePath);
        onRecentDocumentsChanged?.();
      }
    }
  );
};

const getFormat = (filePath: string) => {
  const extension = path.extname(filePath).slice(1).toLowerCase();
  const entry = Object.entries(SAVE_FORMATS).find(([, format]) =>
    (format.extensions as readonly string[]).includes(extension)
  );

  return entry ? (entry[0] as SaveFormat) : null;
};

const resolveFormat = (chosenPath: string, formats: SaveFormat[]) => {
  const format = getFormat(chosenPath);

  if (format && formats.includes(format)) {
    return { filePath: chosenPath, format };
  }

  return {
    filePath: `${chosenPath}.${SAVE_FORMATS[formats[0]].extensions[0]}`,
    format: formats[0],
  };
};
