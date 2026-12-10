import {
  createPunchPackage,
  PUNCH_DOCUMENT_MIME_TYPE,
} from "@punchpress/punch-schema";
import { fileSave } from "browser-fs-access";
import { rememberBrowserRecentDocument } from "./browser-recent-documents";
import type { PunchDocumentHandle } from "./web-document-files";

export type SaveFormat = "jpg" | "png" | "punch" | "svg";

export interface SaveFileAsResult {
  fileHandle: PunchDocumentHandle;
  fileName: string;
  format: SaveFormat;
}

interface SaveFileAsOptions {
  baseName: string;
  directoryPath?: string | null;
  // Builds the file once the user has picked its format.
  encode: (format: SaveFormat) => Promise<Blob>;
  formats: SaveFormat[];
}

const SAVE_FORMATS: Record<
  SaveFormat,
  { description: string; extensions: string[]; mimeType: string }
> = {
  jpg: {
    description: "JPEG image",
    extensions: [".jpg", ".jpeg"],
    mimeType: "image/jpeg",
  },
  png: {
    description: "PNG image",
    extensions: [".png"],
    mimeType: "image/png",
  },
  punch: {
    description: "PunchPress document",
    extensions: [".punch"],
    mimeType: PUNCH_DOCUMENT_MIME_TYPE,
  },
  svg: { description: "SVG", extensions: [".svg"], mimeType: "image/svg+xml" },
};

export const getSaveFormatMimeType = (format: SaveFormat) =>
  SAVE_FORMATS[format].mimeType;

export const encodePunchDocument = (contents: string) =>
  new Blob([createPunchPackage(contents)], {
    type: PUNCH_DOCUMENT_MIME_TYPE,
  });

/**
 * Asks where to save, offering every format in `formats` the way Open lists
 * every format it reads, then writes the file in the picked format. Resolves
 * null when the user cancels.
 */
export const saveFileAs = async (
  options: SaveFileAsOptions
): Promise<SaveFileAsResult | null> => {
  const desktopDocumentFiles = window.electron?.documentFiles;

  if (desktopDocumentFiles) {
    const target = await desktopDocumentFiles.chooseSavePath({
      defaultBaseName: options.baseName,
      directoryPath: options.directoryPath ?? null,
      formats: options.formats,
    });

    if (!target) {
      return null;
    }

    const blob = await options.encode(target.format);
    await desktopDocumentFiles.writeSavedFile({
      contents: await blob.arrayBuffer(),
      filePath: target.filePath,
    });

    return {
      fileHandle: target.filePath,
      fileName: target.fileName,
      format: target.format,
    };
  }

  try {
    return "showSaveFilePicker" in window
      ? await saveWithPicker(options)
      : await saveWithDownload(options);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return null;
    }

    throw error;
  }
};

const saveWithPicker = async ({
  baseName,
  encode,
  formats,
}: SaveFileAsOptions) => {
  const handle: FileSystemFileHandle = await window.showSaveFilePicker({
    excludeAcceptAllOption: true,
    suggestedName: `${baseName}${SAVE_FORMATS[formats[0]].extensions[0]}`,
    types: formats.map((format) => ({
      accept: {
        [SAVE_FORMATS[format].mimeType]: SAVE_FORMATS[format].extensions,
      },
      description: SAVE_FORMATS[format].description,
    })),
  });
  const format = getFormatFromName(handle.name, formats);
  const blob = await encode(format);
  const writable = await handle.createWritable();
  await writable.write(blob);
  await writable.close();

  if (format === "punch") {
    await rememberBrowserRecentDocument(handle);
  }

  return { fileHandle: handle, fileName: handle.name, format };
};

// Browsers without a save picker download the first format.
const saveWithDownload = async ({
  baseName,
  encode,
  formats,
}: SaveFileAsOptions) => {
  const [format] = formats;
  const { description, extensions, mimeType } = SAVE_FORMATS[format];
  const fileName = `${baseName}${extensions[0]}`;

  await fileSave(encode(format), {
    description,
    extensions,
    fileName,
    mimeTypes: [mimeType],
  });

  return { fileHandle: null, fileName, format };
};

const getFormatFromName = (fileName: string, formats: SaveFormat[]) => {
  const name = fileName.toLowerCase();

  return (
    formats.find((format) =>
      SAVE_FORMATS[format].extensions.some((extension) =>
        name.endsWith(extension)
      )
    ) ?? formats[0]
  );
};
