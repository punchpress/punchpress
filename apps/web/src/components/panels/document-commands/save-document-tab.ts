import type { Editor } from "@punchpress/engine";
import {
  getImageExportArtboard,
  renderArtboardImage,
} from "@/platform/artboard-image-export";
import { encodeDesign, writeDesignFile } from "@/platform/design-files";
import {
  encodeSvgDocument,
  type SaveFormat,
  saveFileAs,
} from "@/platform/save-file-as";
import {
  getShadowRecoveryKey,
  saveShadowRecovery,
} from "@/platform/shadow-recovery";
import {
  getDocumentBaseName,
  type PunchDocumentHandle,
  saveSvgDocumentFile,
} from "@/platform/web-document-files";
import {
  type PunchFolderHandle,
  saveFolderWorkspace,
} from "@/platform/web-folder-workspace";

interface FileTab {
  baseName: string;
  editor: Editor;
  fileHandle: PunchDocumentHandle;
  id: string;
  storageKind?: "design" | "folder" | "svg";
}

type UpdateIdentity = (
  tabId: string,
  identity: {
    baseName: string | null;
    fileHandle: PunchDocumentHandle;
    storageKind?: "design" | "folder" | "svg";
  }
) => void;

interface SaveDocumentTabOptions {
  tab: FileTab;
  updateIdentity: UpdateIdentity;
  writeFile?: typeof saveSvgDocumentFile;
  writeFolder?: typeof saveFolderWorkspace;
}

const persistShadowRecovery = async (
  editor: Editor,
  fileHandle: PunchDocumentHandle,
  fileName: string | null
) => {
  const key = getShadowRecoveryKey(fileHandle, fileName);
  if (!key) {
    return;
  }

  const recovery = await editor.document.createShadowRecoverySnapshotAsync();
  await saveShadowRecovery(key, recovery);
};

export const saveDocumentTab = async ({
  tab,
  updateIdentity,
  writeFile = saveSvgDocumentFile,
  writeFolder = saveFolderWorkspace,
}: SaveDocumentTabOptions) => {
  const checkpoint = tab.editor.document.createSaveCheckpoint();

  if (tab.storageKind === "design") {
    if (!tab.fileHandle)
      return saveDocumentTabAs({ tab, updateIdentity, designOnly: true });
    const saved = await writeDesignFile(
      tab.editor,
      tab.baseName,
      tab.fileHandle
    );
    if (saved.canceled) return null;
    tab.editor.document.markSaved(checkpoint);
    return { copy: false, fileName: saved.fileName };
  }

  if (tab.storageKind === "folder") {
    const bundle = await tab.editor.document.buildFolderWorkspaceAsync();
    const existingFolderHandle =
      typeof tab.fileHandle === "string" ||
      (tab.fileHandle &&
        typeof tab.fileHandle === "object" &&
        tab.fileHandle.kind === "directory")
        ? (tab.fileHandle as PunchFolderHandle)
        : null;
    const result = await writeFolder(
      bundle,
      tab.baseName,
      existingFolderHandle
    );

    if (result.canceled) {
      return null;
    }

    const savedHandle = result.folderHandle || tab.fileHandle;
    updateIdentity(tab.id, {
      baseName: result.folderName || tab.baseName,
      fileHandle: savedHandle,
      storageKind: "folder",
    });
    tab.editor.document.markSaved(checkpoint);
    await persistShadowRecovery(tab.editor, savedHandle, result.folderName);

    return { copy: false, fileName: result.folderName };
  }

  const svgContents = await tab.editor.document.saveSvgAsync();
  const result = await writeFile(svgContents, tab.baseName, tab.fileHandle);

  if (result.canceled) {
    return null;
  }

  const savedHandle = result.fileHandle || tab.fileHandle;
  updateIdentity(tab.id, {
    baseName: result.fileName ? getDocumentBaseName(result.fileName) : null,
    fileHandle: savedHandle,
    storageKind: "svg",
  });
  tab.editor.document.markSaved(checkpoint);
  await persistShadowRecovery(tab.editor, savedHandle, result.fileName);

  return { copy: false, fileName: result.fileName };
};

export const saveDocumentTabAsFolder = async ({
  tab,
  updateIdentity,
  writeFolder = saveFolderWorkspace,
}: {
  tab: FileTab;
  updateIdentity: UpdateIdentity;
  writeFolder?: typeof saveFolderWorkspace;
}) => {
  const checkpoint = tab.editor.document.createSaveCheckpoint();
  const bundle = await tab.editor.document.buildFolderWorkspaceAsync();
  const result = await writeFolder(bundle, tab.baseName, null);

  if (result.canceled) {
    return null;
  }

  const savedHandle = result.folderHandle || tab.fileHandle;
  updateIdentity(tab.id, {
    baseName: result.folderName || tab.baseName,
    fileHandle: savedHandle,
    storageKind: "folder",
  });
  tab.editor.document.markSaved(checkpoint);
  await persistShadowRecovery(tab.editor, savedHandle, result.folderName);

  return { copy: false, fileName: result.folderName };
};

export const saveDocumentTabAs = async ({
  designOnly = false,
  saveFile = saveFileAs,
  tab,
  updateIdentity,
}: {
  designOnly?: boolean;
  saveFile?: typeof saveFileAs;
  tab: FileTab;
  updateIdentity: UpdateIdentity;
}) => {
  const checkpoint = tab.editor.document.createSaveCheckpoint();
  const artboard = getImageExportArtboard(tab.editor);
  const formats: SaveFormat[] = designOnly
    ? ["design"]
    : artboard
      ? ["design", "svg", "png", "jpg"]
      : ["design", "svg"];
  const result = await saveFile({
    baseName: tab.baseName,
    directoryPath: typeof tab.fileHandle === "string" ? tab.fileHandle : null,
    encode: async (format, fileName) => {
      if (format === "design")
        return encodeDesign(
          tab.editor,
          fileName ? getDocumentBaseName(fileName) : tab.baseName
        );
      if (format === "png" || format === "jpg") {
        return renderArtboardImage(tab.editor, artboard, format);
      }

      return encodeSvgDocument(await tab.editor.document.saveSvgAsync());
    },
    formats,
  });

  if (!result) {
    return null;
  }

  if (result.format !== "svg" && result.format !== "design") {
    return { copy: true, fileName: result.fileName };
  }

  const savedHandle = result.fileHandle;
  updateIdentity(tab.id, {
    baseName: getDocumentBaseName(result.fileName),
    fileHandle: savedHandle,
    storageKind: result.format,
  });
  tab.editor.document.markSaved(checkpoint);
  if (result.format === "svg")
    await persistShadowRecovery(tab.editor, savedHandle, result.fileName);

  return { copy: false, fileName: result.fileName };
};
