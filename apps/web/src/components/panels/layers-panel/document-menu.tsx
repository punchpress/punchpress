import { lazy, Suspense, useState } from "react";
import { EditIcon } from "@/components/icons/editing";
import { HomeIcon } from "@/components/icons/navigation";
import { MenuGroup, MenuItem, MenuSeparator } from "@/components/ui/menu";
import { useWorkspaceCommand } from "@/platform/desktop-menu/use-workspace-command";
import { loadSettingsDialog } from "@/platform/idle-prefetch";
import { useWindowEvent } from "@/platform/use-window-event";
import type { PunchRecentDocument } from "@/platform/web-document-files";
import { useWorkspace } from "@/workspace/use-workspace";
import {
  HOME_TAB_ID,
  SCRATCHPAD_TAB_ID,
} from "@/workspace/workspace-tab-helpers";
import type { DocumentCommand } from "../document-commands/document-command-utils";
import { LayersMainMenu } from "./layers-main-menu";
import { getDuplicateRecentDocumentNames } from "./recent-documents";
import { RecentDocumentsMenu } from "./recent-documents-menu";

const LazySettingsDialog = lazy(() =>
  loadSettingsDialog().then((module) => ({ default: module.SettingsDialog }))
);

interface DocumentMenuProps {
  documentCommands: {
    clearRecentDocumentsSafely: () => void;
    openRecentDocumentSafely: (recentDocument: PunchRecentDocument) => void;
    recentDocuments: PunchRecentDocument[];
    runDocumentCommandSafely: (command: DocumentCommand) => void;
  };
}

export const DocumentMenu = ({ documentCommands }: DocumentMenuProps) => {
  const { isHome, focusTab, roomEditor } = useWorkspace();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [section, setSection] = useState<string>();
  useWorkspaceCommand((action) => {
    const sections = {
      settings: undefined,
      shortcuts: "Shortcuts",
      diagnostics: "Diagnostics",
      destinations: "Send To",
    };
    if (
      action === "settings" ||
      action === "shortcuts" ||
      action === "diagnostics" ||
      action === "destinations"
    ) {
      setSection(sections[action]);
      setIsSettingsOpen(true);
    }
  });
  useWindowEvent("keydown", (event) => {
    if (
      (event.metaKey || event.ctrlKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key === "," &&
      !event.defaultPrevented
    ) {
      if (
        !isSettingsOpen &&
        document.querySelector('[role="dialog"],[role="alertdialog"]')
      )
        return;
      event.preventDefault();
      setIsSettingsOpen(true);
    }
  });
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
        navigation={
          !isHome && (
            <>
              <MenuGroup>
                <MenuItem onClick={() => focusTab(HOME_TAB_ID)}>
                  <HomeIcon />
                  Home
                </MenuItem>
                {!roomEditor && (
                  <MenuItem onClick={() => focusTab(SCRATCHPAD_TAB_ID)}>
                    <EditIcon />
                    Scratchpad
                  </MenuItem>
                )}
              </MenuGroup>
              <MenuSeparator />
            </>
          )
        }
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
      {isSettingsOpen && (
        <Suspense fallback={null}>
          <LazySettingsDialog
            initialSection={section}
            onOpenChange={(open) => {
              if (!open) setSection(undefined);
              setIsSettingsOpen(open);
            }}
            open={isSettingsOpen}
          />
        </Suspense>
      )}
    </>
  );
};
