import { useCallback, useRef, useState } from "react";
import type { ShowToastOptions } from "@/components/ui/toast";
import {
  clearRecentPreviewCache,
  pauseRecentPreviews,
  resumeRecentPreviews,
} from "@/platform/use-recent-preview";
import {
  clearRecentPunchDocumentFiles,
  getRecentPunchDocumentFiles,
  openRecentPunchDocumentFile,
  type PunchDocumentHandle,
  type PunchRecentDocument,
} from "@/platform/web-document-files";
import { findLiveMatchingFileTab } from "@/workspace/workspace-file-identity";
import type { DocumentCommandsWorkspace } from "./document-command-types";
import type { DocumentCommand } from "./document-command-utils";
import { finishOpenedDocumentFlow } from "./document-open-notices";

interface RecentDocumentTab {
  fileHandle?: PunchDocumentHandle;
  id: string;
}

interface UseRecentDocumentsOptions {
  focusTab: (tabId: string) => Promise<void> | void;
  handleActionError: (command: DocumentCommand, error: unknown) => void;
  showToast: (options: ShowToastOptions) => void;
  tabs: readonly RecentDocumentTab[];
  workspace: DocumentCommandsWorkspace;
}

export const useRecentDocuments = ({
  focusTab,
  handleActionError,
  showToast,
  tabs,
  workspace,
}: UseRecentDocumentsOptions) => {
  const [recentDocuments, setRecentDocuments] = useState<PunchRecentDocument[]>(
    []
  );
  const [openingRecentDocumentId, setOpeningRecentDocumentId] = useState<
    string | null
  >(null);
  const openingRecentRef = useRef<string | null>(null);
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;

  const refreshRecentDocuments = useCallback(async () => {
    setRecentDocuments(await getRecentPunchDocumentFiles());
  }, []);

  const finishOpenedDocument = useCallback(
    async (rawOpenedDocument: unknown) => {
      await finishOpenedDocumentFlow({
        handleActionError,
        onRefreshRecentDocuments: refreshRecentDocuments,
        rawOpenedDocument,
        showToast,
        workspace,
      });
    },
    [handleActionError, refreshRecentDocuments, showToast, workspace]
  );

  const openRecentDocumentSafely = useCallback(
    async (recentDocument: PunchRecentDocument) => {
      if (openingRecentRef.current) {
        return;
      }

      const candidateHandle =
        recentDocument.filePath ?? recentDocument.fileHandle;

      if (candidateHandle) {
        const existingTab = await findLiveMatchingFileTab(
          () => tabsRef.current,
          candidateHandle
        );

        if (existingTab) {
          await focusTab(existingTab.id);
          return;
        }
      }

      openingRecentRef.current = recentDocument.id;
      setOpeningRecentDocumentId(recentDocument.id);
      pauseRecentPreviews();

      try {
        const openedDocument =
          await openRecentPunchDocumentFile(recentDocument);

        if (!openedDocument) {
          void refreshRecentDocuments().catch((error) => {
            console.error(error);
          });
          return;
        }
        await finishOpenedDocument(openedDocument);
      } catch (error) {
        handleActionError("open", error);
      } finally {
        if (openingRecentRef.current === recentDocument.id) {
          openingRecentRef.current = null;
          setOpeningRecentDocumentId(null);
        }
        resumeRecentPreviews();
      }
    },
    [finishOpenedDocument, focusTab, handleActionError, refreshRecentDocuments]
  );

  const clearRecentDocumentsSafely = useCallback(() => {
    clearRecentPunchDocumentFiles()
      .then(() => {
        clearRecentPreviewCache();
        setRecentDocuments([]);
      })
      .catch((error) => {
        handleActionError("open", error);
      });
  }, [handleActionError]);

  return {
    clearRecentDocumentsSafely,
    finishOpenedDocument,
    openingRecentDocumentId,
    openRecentDocumentSafely,
    recentDocuments,
    refreshRecentDocuments,
  };
};
