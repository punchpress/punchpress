import { restoreFromShadowRecoverySnapshot } from "@punchpress/engine";
import type { LocalFontDescriptor } from "@punchpress/punch-schema";
import {
  getMissingDocumentFonts,
  MissingDocumentFontsError,
} from "@punchpress/punch-schema";
import { useEffectEvent, useState } from "react";
import { useShowToast } from "@/components/ui/toast";
import {
  getImageExportArtboard,
  renderArtboardImage,
} from "@/platform/artboard-image-export";
import { type SaveFormat, saveFileAs } from "@/platform/save-file-as";
import { tryParseEmbeddedDocument } from "@/platform/svg-embedded-import";
import { showSvgImportToast } from "@/platform/svg-import-toast";
import { useDocumentCommandTriggers } from "@/platform/use-document-command-triggers";
import {
  clearRecentPunchDocumentFiles,
  getRecentPunchDocumentFiles,
  openDocumentFile,
  openRecentPunchDocumentFile,
  openSvgImportFile,
  type PunchRecentDocument,
} from "@/platform/web-document-files";
import { openFolderWorkspace } from "@/platform/web-folder-workspace";
import { useWorkspace } from "@/workspace/use-workspace";
import { useEditor } from "../../../editor-react/use-editor";
import {
  getSvgImportTargetCenter,
  normalizeOpenedDocumentInput,
} from "./document-command-helpers";
import type {
  DocumentCommandsWorkspace,
  DocumentOpenResolution,
  NewFileRequest,
  OpenedDocumentAssets,
} from "./document-command-types";
import {
  type DocumentCommand,
  formatFontList,
  getDocumentCommandErrorTitle,
} from "./document-command-utils";
import {
  saveDocumentTab as saveFileTab,
  saveDocumentTabAs as saveFileTabAs,
  saveDocumentTabAsFolder as saveFileTabAsFolder,
} from "./save-document-tab";
import { useEditorModalBlocking } from "./use-editor-modal-blocking";
import { useUnsavedDocumentWarning } from "./use-unsaved-document-warning";

const LEADING_DOT_SLASH_RE = /^\.\//;

export const useDocumentCommands = () => {
  const editor = useEditor();
  const workspace = useWorkspace() as unknown as DocumentCommandsWorkspace;
  const showToast = useShowToast();
  const electronDocumentCommands =
    typeof window === "undefined"
      ? undefined
      : window.electron?.documentCommands;
  const [isNewFileDialogOpen, setIsNewFileDialogOpen] = useState(false);
  const [isMissingFontsExportDialogOpen, setIsMissingFontsExportDialogOpen] =
    useState(false);
  const [missingFontsForExport, setMissingFontsForExport] = useState<
    LocalFontDescriptor[]
  >([]);
  const [recentDocuments, setRecentDocuments] = useState<PunchRecentDocument[]>(
    []
  );

  const refreshRecentDocuments = useEffectEvent(async () => {
    setRecentDocuments(await getRecentPunchDocumentFiles());
  });

  const handleActionError = useEffectEvent(
    (command: DocumentCommand, error: unknown) => {
      if (command === "export" && error instanceof MissingDocumentFontsError) {
        setMissingFontsForExport(error.missingFonts);
        setIsMissingFontsExportDialogOpen(true);
        return;
      }

      console.error(error);
      const title = getDocumentCommandErrorTitle(command);
      const description =
        error instanceof Error ? error.message : "Unknown file error.";

      showToast({
        message: `${title}: ${description}`,
        priority: "high",
        type: "error",
      });
    }
  );

  const showMissingFontWarning = useEffectEvent(
    (resolution?: DocumentOpenResolution | null) => {
      if (!resolution?.missingFonts || resolution.missingFonts.length === 0) {
        return;
      }

      const fontList = formatFontList(resolution.missingFonts);
      const message =
        resolution.catalogState === "ready"
          ? `${fontList} is not installed. Saved fonts are unchanged; choose a replacement in Text properties if needed.`
          : `Saved font${resolution.missingFonts.length === 1 ? "" : "s"} ${fontList} could not be checked. Text uses a temporary preview until local fonts are available.`;

      showToast({
        message,
        type: "warning",
      });
    }
  );

  const showOpenNotices = useEffectEvent(
    (
      resolution?: DocumentOpenResolution | null,
      openedDocument?: OpenedDocumentAssets | null
    ) => {
      showMissingFontWarning(resolution);

      if ((resolution?.externalVisualEdits?.length ?? 0) > 0) {
        const count = resolution?.externalVisualEdits?.length ?? 0;
        showToast({
          message: `Preserved external vector edits on ${count} layer${count === 1 ? "" : "s"}.`,
          type: "info",
        });
      }

      if (resolution?.shadowRecovery && resolution?.editor) {
        const recoveryEditor = resolution.editor;
        const shadowRecovery = resolution.shadowRecovery;
        showToast({
          actionProps: {
            children: "Recover",
            onClick: () => {
              restoreFromShadowRecoverySnapshot(
                shadowRecovery,
                resolution.strippedSvgSource || "",
                openedDocument?.assets
                  ? (relativePath: string) =>
                      openedDocument.assets?.[
                        relativePath.replace(LEADING_DOT_SLASH_RE, "")
                      ] ?? null
                  : undefined
              )
                .then((restored) => {
                  recoveryEditor.loadSnapshot(restored);
                  showToast({
                    message: "Recovered editable PunchPress layers.",
                    type: "success",
                  });
                })
                .catch((error) => {
                  handleActionError("open", error);
                });
            },
          },
          message:
            "External edits stripped PunchPress metadata from this SVG. Recover editable layers?",
          priority: "high",
          type: "warning",
        });
      }
    }
  );

  const finishOpenedDocument = useEffectEvent(
    async (rawOpenedDocument: unknown) => {
      const openedDocument = normalizeOpenedDocumentInput(rawOpenedDocument);

      if (!openedDocument) {
        return;
      }

      if (openedDocument.kind === "image") {
        await workspace.openImageTab(openedDocument);
        return;
      }

      if (openedDocument.kind === "multi-file") {
        const resolution = await workspace.openMultiFileTab(openedDocument);
        showOpenNotices(resolution, openedDocument);
        return;
      }

      if (openedDocument.kind === "folder") {
        try {
          const resolution = await workspace.openFolderTab(openedDocument);
          if (resolution?.empty) {
            showToast({
              message: `No SVG, PNG, or JPG files found in "${resolution.folderName}".`,
              type: "info",
            });
            return;
          }
          showOpenNotices(resolution, openedDocument);
        } finally {
          await refreshRecentDocuments();
        }
        return;
      }

      try {
        const resolution = await workspace.openDocumentTab(openedDocument);
        showOpenNotices(resolution, openedDocument);
      } finally {
        await refreshRecentDocuments();
      }
    }
  );

  const saveDocumentTab = useEffectEvent(
    async (
      tab = workspace.activeTab,
      mode: "folder" | "save" | "save-as" = "save"
    ) => {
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
        message: saved.copy
          ? `Saved a copy as ${fileName}`
          : `Saved ${fileName}`,
        type: "success",
      });
      await refreshRecentDocuments();
      return !tab.editor.isDirty;
    }
  );

  const isAnyFileBackedDocumentDirty = useEffectEvent(() => {
    return workspace.tabs.some((tab) => tab.kind === "file" && tab.isDirty);
  });
  const {
    confirmClosingDirtyDocument,
    confirmQuittingDirtyDocument,
    unsavedDocumentDialogProps,
  } = useUnsavedDocumentWarning(isAnyFileBackedDocumentDirty, () =>
    saveDocumentTab(workspace.activeTab)
  );

  const handleNewDocument = useEffectEvent(() => {
    setIsNewFileDialogOpen(true);
  });

  const handleCreateNewDocument = useEffectEvent((request: NewFileRequest) => {
    workspace.createNewFileTab(request);
    setIsNewFileDialogOpen(false);
  });

  const handleOpenDocument = useEffectEvent(async () => {
    const openedDocument = await openDocumentFile();
    await finishOpenedDocument(openedDocument);
  });

  const handleOpenFolder = useEffectEvent(async () => {
    const openedFolder = await openFolderWorkspace();
    await finishOpenedDocument(openedFolder);
  });

  const handleImportSvg = useEffectEvent(async () => {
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
  });

  // Export offers PNG and JPG of the artboard (the selected one, or the
  // document's only one) and SVG of the whole document.
  const handleExportDocument = useEffectEvent(async () => {
    // Fonts block every export format, so say so before asking where to save.
    const missingFonts = getMissingDocumentFonts(
      editor.nodes,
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

        return new Blob([await editor.exportDocument()], {
          type: "image/svg+xml",
        });
      },
      formats,
    });

    if (result) {
      showToast({ message: `Exported ${result.fileName}`, type: "success" });
    }
  });

  const runDocumentCommand = useEffectEvent(
    async (command: DocumentCommand) => {
      if (command === "new") {
        handleNewDocument();
        return;
      }

      if (command === "open") {
        await handleOpenDocument();
        return;
      }

      if (command === "open-folder") {
        await handleOpenFolder();
        return;
      }

      if (command === "import-svg") {
        await handleImportSvg();
        return;
      }

      if (command === "save") {
        await saveDocumentTab(workspace.activeTab, "save");
        return;
      }

      if (command === "save-as") {
        await saveDocumentTab(workspace.activeTab, "save-as");
        return;
      }

      if (command === "save-folder") {
        await saveDocumentTab(workspace.activeTab, "folder");
        return;
      }

      await handleExportDocument();
    }
  );

  const runDocumentCommandSafely = useEffectEvent(
    (command: DocumentCommand) => {
      runDocumentCommand(command).catch((error) => {
        handleActionError(command, error);
      });
    }
  );

  const closeTabSafely = useEffectEvent(async (tabId: string) => {
    const tab = workspace.tabs.find((entry) => entry.id === tabId);

    if (!tab) {
      return;
    }

    if (tab.kind !== "file" || !tab.isDirty) {
      workspace.closeTab(tabId);
      return;
    }

    workspace.focusTab(tabId);
    const shouldClose = await confirmClosingDirtyDocument(() =>
      saveDocumentTab(tab)
    );

    if (shouldClose) {
      workspace.closeTab(tabId);
    }
  });

  const openRecentDocumentSafely = useEffectEvent(
    async (recentDocument: PunchRecentDocument) => {
      try {
        const openedDocument =
          await openRecentPunchDocumentFile(recentDocument);

        await finishOpenedDocument(openedDocument);
      } catch (error) {
        handleActionError("open", error);
      }
    }
  );

  const clearRecentDocumentsSafely = useEffectEvent(() => {
    clearRecentPunchDocumentFiles()
      .then(() => {
        setRecentDocuments([]);
      })
      .catch((error) => {
        handleActionError("open", error);
      });
  });

  const confirmQuittingAllDirtyTabs = useEffectEvent(async () => {
    const dirtyTabs = workspace.tabs.filter(
      (tab) => tab.kind === "file" && tab.isDirty
    );

    for (const tab of dirtyTabs) {
      workspace.focusTab(tab.id);
      const shouldContinue = await confirmQuittingDirtyDocument(() =>
        saveDocumentTab(tab)
      );

      if (!shouldContinue) {
        return false;
      }
    }

    return true;
  });

  useDocumentCommandTriggers({
    confirmQuittingDirtyDocument: confirmQuittingAllDirtyTabs,
    electronDocumentCommands,
    finishOpenedDocument,
    handleActionError,
    isDocumentDirty: isAnyFileBackedDocumentDirty,
    refreshRecentDocuments,
    runDocumentCommandSafely,
  });

  useEditorModalBlocking(
    isMissingFontsExportDialogOpen ||
      isNewFileDialogOpen ||
      unsavedDocumentDialogProps.open
  );

  return {
    clearRecentDocumentsSafely,
    closeTabSafely,
    missingFontsExportDialogProps: {
      missingFonts: missingFontsForExport,
      onOpenChange: setIsMissingFontsExportDialogOpen,
      open: isMissingFontsExportDialogOpen,
    },
    newFileDialogProps: {
      onCreate: handleCreateNewDocument,
      onOpenChange: setIsNewFileDialogOpen,
      open: isNewFileDialogOpen,
    },
    openRecentDocumentSafely,
    recentDocuments,
    runDocumentCommandSafely,
    unsavedDocumentDialogProps,
  };
};
