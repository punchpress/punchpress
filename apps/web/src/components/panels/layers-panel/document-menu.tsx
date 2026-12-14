import { useState } from "react";
import type { PunchRecentDocument } from "@/platform/web-document-files";
import { useWorkspace } from "@/workspace/use-workspace";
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

export const DocumentMenu = ({ documentCommands }: DocumentMenuProps) => {
  const { isHome } = useWorkspace();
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
        isHome={isHome}
        onOpenSettings={setIsSettingsOpen}
        runDocumentCommandSafely={runDocumentCommandSafely}
      >
        <RecentDocumentsMenu
          clearRecentDocumentsSafely={clearRecentDocumentsSafely}
          duplicateRecentDocumentNames={getDuplicateRecentDocumentNames(
            recentDocuments.slice(0, 10)
          )}
          openRecentDocumentSafely={openRecentDocumentSafely}
          recentDocuments={recentDocuments.slice(0, 10)}
        />
      </LayersMainMenu>
      <SettingsDialog onOpenChange={setIsSettingsOpen} open={isSettingsOpen} />
    </>
  );
};
