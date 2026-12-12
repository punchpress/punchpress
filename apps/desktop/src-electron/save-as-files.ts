import { writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DESKTOP_INVOKE_CHANNELS,
  type DesktopSaveFormat,
} from "@punchpress/desktop-ipc";
import { handleDesktopInvoke } from "./typed-ipc.js";

// Save As and Export: the dialog lists every format the caller offers, the
// renderer encodes whichever the user picked, then writes it here. Only a
// path this dialog returned can be written, and only once.
const SAVE_FORMATS = {
  jpg: { extensions: ["jpg", "jpeg"], name: "JPEG image" },
  png: { extensions: ["png"], name: "PNG image" },
  svg: { extensions: ["svg"], name: "PunchPress SVG" },
} as const satisfies Record<
  DesktopSaveFormat,
  { extensions: readonly string[]; name: string }
>;

interface SaveAsDependencies {
  onRecentDocumentsChanged?: () => void;
  rememberRecentDocument: (filePath: string) => Promise<unknown> | void;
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

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentChooseSavePath,
    async (_event, payload) => {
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

  handleDesktopInvoke(
    DESKTOP_INVOKE_CHANNELS.documentWriteSavedFile,
    async (_event, payload) => {
      if (!approvedPaths.delete(payload.filePath)) {
        throw new Error("Choose where to save before writing.");
      }

      await writeFile(
        payload.filePath,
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

      if (getFormat(payload.filePath) === "svg") {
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

  return entry ? (entry[0] as DesktopSaveFormat) : null;
};

const resolveFormat = (chosenPath: string, formats: DesktopSaveFormat[]) => {
  const format = getFormat(chosenPath);

  if (format && formats.includes(format)) {
    return { filePath: chosenPath, format };
  }

  return {
    filePath: `${chosenPath}.${SAVE_FORMATS[formats[0]].extensions[0]}`,
    format: formats[0],
  };
};
