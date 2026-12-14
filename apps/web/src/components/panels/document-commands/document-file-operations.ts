import type { Editor } from "@punchpress/engine";
import {
  getMissingDocumentFonts,
  MissingDocumentFontsError,
} from "@punchpress/punch-schema";
import type { ShowToastOptions } from "@/components/ui/toast";
import {
  getImageExportArtboard,
  renderArtboardImage,
} from "@/platform/artboard-image-export";
import { type SaveFormat, saveFileAs } from "@/platform/save-file-as";
import { tryParseEmbeddedDocument } from "@/platform/svg-embedded-import";
import { showSvgImportToast } from "@/platform/svg-import-toast";
import { openSvgImportFile } from "@/platform/web-document-files";
import { getSvgImportTargetCenter } from "./document-command-helpers";
import type {
  DocumentCommandsWorkspace,
  DocumentTabSummary,
} from "./document-command-types";
import {
  saveDocumentTab as saveFileTab,
  saveDocumentTabAs as saveFileTabAs,
  saveDocumentTabAsFolder as saveFileTabAsFolder,
} from "./save-document-tab";

type ShowToast = (options: ShowToastOptions) => void;

export const saveWorkspaceDocumentTab = async ({
  mode,
  onRefreshRecentDocuments,
  showToast,
  tab,
  workspace,
}: {
  mode: "folder" | "save" | "save-as";
  onRefreshRecentDocuments: () => Promise<void>;
  showToast: ShowToast;
  tab: DocumentTabSummary;
  workspace: DocumentCommandsWorkspace;
}) => {
  if (tab.kind === "scratchpad") {
    showToast({
      message: "Scratchpad saves automatically.",
      type: "info",
    });
    return false;
  }

  let saved: { copy: boolean; fileName: string | null } | null = null;
  if (mode === "folder") {
    saved = await saveFileTabAsFolder({
      tab,
      updateIdentity: workspace.updateTabFileIdentity,
    });
  } else if (mode === "save-as") {
    saved = await saveFileTabAs({
      tab,
      updateIdentity: workspace.updateTabFileIdentity,
    });
  } else {
    saved = await saveFileTab({
      tab,
      updateIdentity: workspace.updateTabFileIdentity,
    });
  }

  if (!saved) {
    return false;
  }

  const fileName =
    saved.fileName ||
    (mode === "folder" || tab.storageKind === "folder"
      ? tab.baseName
      : `${tab.baseName}.svg`);
  showToast({
    message: saved.copy ? `Saved a copy as ${fileName}` : `Saved ${fileName}`,
    type: "success",
  });
  await onRefreshRecentDocuments();
  return !tab.editor.document.isDirty;
};

export const importSvgIntoDocument = async ({
  editor,
  showToast,
  workspace,
}: {
  editor: Editor;
  showToast: ShowToast;
  workspace: DocumentCommandsWorkspace;
}) => {
  const openedSvg = await openSvgImportFile();

  if (!openedSvg) {
    return;
  }

  const embedded = await tryParseEmbeddedDocument(openedSvg.contents);

  if (embedded.kind === "document") {
    await workspace.openDocumentTab({
      contents: openedSvg.contents,
      fileHandle: null,
      fileName: openedSvg.fileName,
    });
    showToast({
      message: `Restored design from ${openedSvg.fileName}`,
      type: "success",
    });
    return;
  }

  if (embedded.kind === "error") {
    throw embedded.error;
  }

  const result = await editor.putExternalContent({
    point: getSvgImportTargetCenter(editor),
    text: openedSvg.contents,
    type: "svg-text",
  });
  showSvgImportToast(editor, openedSvg.fileName, result);
};

export const exportCurrentDocument = async ({
  editor,
  showToast,
  workspace,
}: {
  editor: Editor;
  showToast: ShowToast;
  workspace: DocumentCommandsWorkspace;
}) => {
  const missingFonts = getMissingDocumentFonts(
    editor.nodes.all,
    editor.availableFonts
  );

  if (missingFonts.length > 0) {
    throw new MissingDocumentFontsError(missingFonts);
  }

  const artboard = getImageExportArtboard(editor);
  const formats: SaveFormat[] = artboard ? ["png", "jpg", "svg"] : ["svg"];
  const result = await saveFileAs({
    baseName: artboard?.name || workspace.activeTab.baseName,
    encode: async (format) => {
      if (format === "png" || format === "jpg") {
        return renderArtboardImage(editor, artboard, format);
      }

      return new Blob([await editor.document.export()], {
        type: "image/svg+xml",
      });
    },
    formats,
  });

  if (result) {
    showToast({ message: `Exported ${result.fileName}`, type: "success" });
  }
};
