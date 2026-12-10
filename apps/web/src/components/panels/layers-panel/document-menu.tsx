import { useState } from "react";
import { SettingsDialog } from "../../settings-dialog";
import { LayersMainMenu } from "./layers-main-menu";
import { getDuplicateRecentDocumentNames } from "./recent-documents";
import { RecentDocumentsMenu } from "./recent-documents-menu";

// The logo menu: file commands, recent documents, and Settings.
export const DocumentMenu = ({ documentCommands }) => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const {
    clearRecentDocumentsSafely,
    openRecentDocumentSafely,
    recentDocuments,
    runDocumentCommandSafely,
  } = documentCommands;

  return (
    <>
      <LayersMainMenu
        onOpenSettings={setIsSettingsOpen}
        runDocumentCommandSafely={runDocumentCommandSafely}
      >
        <RecentDocumentsMenu
          clearRecentDocumentsSafely={clearRecentDocumentsSafely}
          duplicateRecentDocumentNames={getDuplicateRecentDocumentNames(
            recentDocuments
          )}
          openRecentDocumentSafely={openRecentDocumentSafely}
          recentDocuments={recentDocuments}
        />
      </LayersMainMenu>
      <SettingsDialog onOpenChange={setIsSettingsOpen} open={isSettingsOpen} />
    </>
  );
};
