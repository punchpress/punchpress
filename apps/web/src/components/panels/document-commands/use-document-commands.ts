import type { LocalFontDescriptor } from "@punchpress/punch-schema";
import { MissingDocumentFontsError } from "@punchpress/punch-schema";
import { useEffectEvent, useState } from "react";
import { useShowToast } from "@/components/ui/toast";
import { useEditorModalBlocking } from "@/embed/use-editor-modal-blocking";
import { useDocumentCommandTriggers } from "@/platform/use-document-command-triggers";
import { useExportRequest } from "@/platform/use-export-request";
import { openDocumentFile } from "@/platform/web-document-files";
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
import { hasUnsavedChanges, waitForDocumentSaves } from "./document-save-order";
import { useRecentDocuments } from "./use-recent-documents";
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

  const {
    clearRecentDocumentsSafely,
    finishOpenedDocument,
    openingRecentDocumentId,
    openRecentDocumentSafely,
    recentDocuments,
    refreshRecentDocuments,
  } = useRecentDocuments({
    focusTab: context.focusTab,
    handleActionError,
    showToast,
    tabs: context.tabs,
    workspace,
  });

  const saveDocumentTab = useEffectEvent(
    async (
      tab = workspace.activeTab,
      mode: "folder" | "save" | "save-as" = "save"
    ) => {
      try {
        return await saveWorkspaceDocumentTab({
          mode,
          onRefreshRecentDocuments: refreshRecentDocuments,
          showToast,
          tab,
          workspace,
        });
      } catch (error) {
        handleActionError("save", error);
        return false;
      }
    }
  );

  const isAnyFileBackedDocumentDirty = useEffectEvent(() => {
    return workspace.tabs.some(hasUnsavedChanges);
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
    const target = workspace.tabs.find((entry) => entry.id === tabId);
    if (!target) return;

    const tab = await waitForDocumentSaves(target);
    if (!hasUnsavedChanges(tab)) {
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

  const confirmQuittingAllDirtyTabs = useEffectEvent(async () => {
    for (const target of workspace.tabs) {
      const tab = await waitForDocumentSaves(target);
      if (!hasUnsavedChanges(tab)) continue;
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
    openingRecentDocumentId,
    openRecentDocumentSafely,
    recentDocuments,
    runDocumentCommandSafely,
    unsavedDocumentDialogProps,
  };
};
