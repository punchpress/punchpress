import type { LocalFontDescriptor } from "@punchpress/punch-schema";
import { MissingDocumentFontsError } from "@punchpress/punch-schema";
import { useEffectEvent, useState } from "react";
import { useShowToast } from "@/components/ui/toast";
import { useDocumentCommandTriggers } from "@/platform/use-document-command-triggers";
import { useExportRequest } from "@/platform/use-export-request";
import {
  clearRecentPunchDocumentFiles,
  getRecentPunchDocumentFiles,
  openDocumentFile,
  openRecentPunchDocumentFile,
  type PunchRecentDocument,
} from "@/platform/web-document-files";
import { openFolderWorkspace } from "@/platform/web-folder-workspace";
import { useWorkspace } from "@/workspace/use-workspace";
import { useEditor } from "../../../editor-react/use-editor";
import type {
  DocumentCommandsWorkspace,
  NewFileRequest,
} from "./document-command-types";
import {
  type DocumentCommand,
  getDocumentCommandErrorTitle,
} from "./document-command-utils";
import {
  importSvgIntoDocument,
  saveWorkspaceDocumentTab,
} from "./document-file-operations";
import { finishOpenedDocumentFlow } from "./document-open-notices";
import { useEditorModalBlocking } from "./use-editor-modal-blocking";
import { useUnsavedDocumentWarning } from "./use-unsaved-document-warning";

export const useDocumentCommands = () => {
  const editor = useEditor();
  const context = useWorkspace();
  const workspace = context as unknown as DocumentCommandsWorkspace;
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

  const exportRequest = useExportRequest(editor, (error) =>
    handleActionError("export", error)
  );

  const finishOpenedDocument = useEffectEvent(
    async (rawOpenedDocument: unknown) => {
      await finishOpenedDocumentFlow({
        handleActionError,
        onRefreshRecentDocuments: refreshRecentDocuments,
        rawOpenedDocument,
        showToast,
        workspace,
      });
    }
  );

  const saveDocumentTab = useEffectEvent(
    async (
      tab = workspace.activeTab,
      mode: "folder" | "save" | "save-as" = "save"
    ) => {
      return saveWorkspaceDocumentTab({
        mode,
        onRefreshRecentDocuments: refreshRecentDocuments,
        showToast,
        tab,
        workspace,
      });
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

  const handleCreateNewDocument = useEffectEvent((request: NewFileRequest) => {
    workspace.createNewFileTab(request);
    setIsNewFileDialogOpen(false);
  });

  const runDocumentCommand = useEffectEvent(
    async (command: DocumentCommand) => {
      if (command === "new") {
        setIsNewFileDialogOpen(true);
        return;
      }

      if (command === "open") {
        await finishOpenedDocument(await openDocumentFile());
        return;
      }

      if (command === "open-folder") {
        await finishOpenedDocument(await openFolderWorkspace());
        return;
      }

      if (context.isHome) return;
      if (command === "import-svg") {
        await importSvgIntoDocument({ editor, showToast, workspace });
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

      exportRequest.open(editor.selection.ids);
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

        if (!openedDocument) {
          await refreshRecentDocuments();
          return;
        }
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
    exportRequest.ids !== null ||
      isMissingFontsExportDialogOpen ||
      isNewFileDialogOpen ||
      unsavedDocumentDialogProps.open
  );

  return {
    clearRecentDocumentsSafely,
    closeTabSafely,
    exportRequest,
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
