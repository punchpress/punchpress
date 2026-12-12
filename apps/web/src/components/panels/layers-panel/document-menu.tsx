import { useState } from "react";
import type { PunchRecentDocument } from "@/platform/web-document-files";
import { SettingsDialog } from "../../settings-dialog";
import type { DocumentCommand } from "../document-commands/document-command-utils";
import { LayersMainMenu } from "./layers-main-menu";
import { getDuplicateRecentDocumentNames } from "./recent-documents";
import { RecentDocumentsMenu } from "./recent-documents-menu";

interface DocumentMenuProps {
  documentCommands: {
    clearRecentDocumentsSafely: () => void;
    openRecentDocumentSafely: (recentDocument: PunchRecentDocument) => void;
    recentDocuments: PunchRecentDocument[];
    runDocumentCommandSafely: (command: DocumentCommand) => void;
  };
}

// The logo menu: file commands, recent documents, and Settings.
export const DocumentMenu = ({ documentCommands }: DocumentMenuProps) => {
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
