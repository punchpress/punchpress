import type { Editor } from "@punchpress/engine";
import {
  getImageExportArtboard,
  renderArtboardImage,
} from "@/platform/artboard-image-export";
import {
  encodePunchDocument,
  type SaveFormat,
  saveFileAs,
} from "@/platform/save-file-as";
import {
  getDocumentBaseName,
  type PunchDocumentHandle,
  savePunchDocumentFile,
} from "@/platform/web-document-files";

interface FileTab {
  baseName: string;
  editor: Editor;
  fileHandle: PunchDocumentHandle;
  id: string;
}

type UpdateIdentity = (
  tabId: string,
  identity: { baseName: string | null; fileHandle: PunchDocumentHandle }
) => void;

interface SaveDocumentTabOptions {
  tab: FileTab;
  updateIdentity: UpdateIdentity;
  writeFile?: typeof savePunchDocumentFile;
}

export const saveDocumentTab = async ({
  tab,
  updateIdentity,
  writeFile = savePunchDocumentFile,
}: SaveDocumentTabOptions) => {
  const checkpoint = tab.editor.createDocumentSaveCheckpoint();
  const snapshot = await tab.editor.serializeDocumentAsync();
  const result = await writeFile(snapshot, tab.baseName, tab.fileHandle);

  if (result.canceled) {
    return null;
  }

  updateIdentity(tab.id, {
    baseName: result.fileName ? getDocumentBaseName(result.fileName) : null,
    fileHandle: result.fileHandle || tab.fileHandle,
  });
  tab.editor.markDocumentSaved(checkpoint);

  return { copy: false, fileName: result.fileName };
};

/**
 * Save As offers `.punch` plus PNG and JPG of the artboard. A `.punch` becomes
 * the tab's file; an image is a flattened copy and leaves the tab as it was.
 */
export const saveDocumentTabAs = async ({
  saveFile = saveFileAs,
  tab,
  updateIdentity,
}: {
  saveFile?: typeof saveFileAs;
  tab: FileTab;
  updateIdentity: UpdateIdentity;
}) => {
  const checkpoint = tab.editor.createDocumentSaveCheckpoint();
  const artboard = getImageExportArtboard(tab.editor);
  const formats: SaveFormat[] = artboard ? ["punch", "png", "jpg"] : ["punch"];
  const result = await saveFile({
    baseName: tab.baseName,
    directoryPath: typeof tab.fileHandle === "string" ? tab.fileHandle : null,
    encode: async (format) => {
      if (format === "png" || format === "jpg") {
        return renderArtboardImage(tab.editor, artboard, format);
      }

      return encodePunchDocument(await tab.editor.serializeDocumentAsync());
    },
    formats,
  });

  if (!result) {
    return null;
  }

  if (result.format !== "punch") {
    return { copy: true, fileName: result.fileName };
  }

  updateIdentity(tab.id, {
    baseName: getDocumentBaseName(result.fileName),
    fileHandle: result.fileHandle || tab.fileHandle,
  });
  tab.editor.markDocumentSaved(checkpoint);

  return { copy: false, fileName: result.fileName };
};
