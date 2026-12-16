import type { ReactNode } from "react";
import logoUrl from "@/assets/logo.svg";
import {
  DesktopUpdateDialog,
  DesktopUpdateMenuItem,
} from "@/components/editor/desktop-update";
import {
  DownloadIcon,
  FolderIcon,
  FolderOpenIcon,
  ImportIcon,
  NewFileIcon,
  SaveIcon,
} from "@/components/icons/documents";
import { SettingsIcon } from "@/components/icons/editing";
import { ChevronDownIcon } from "@/components/icons/navigation";
import { SendIcon } from "@/components/icons/status";
import { Button } from "@/components/ui/button";
import {
  Menu,
  MenuGroup,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
} from "@/components/ui/menu";
import { useEditorValue } from "@/editor-react/use-editor-value";
import { useDesktopUpdateStatus } from "@/hooks/use-desktop-update-status";
import {
  formatSendToTargetLabel,
  getExportTargetFrameIds,
} from "@/platform/export-targets";
import { useExportTargets } from "@/platform/use-export-targets";
import { useRunExportTarget } from "@/platform/use-run-export-target";
import type { DocumentCommand } from "../document-commands/document-command-utils";

interface LayersMainMenuProps {
  isHome?: boolean;
  navigation?: ReactNode;
  children?: ReactNode;
  onOpenSettings: (open: boolean) => void;
  runDocumentCommandSafely: (command: DocumentCommand) => void;
}

export const LayersMainMenu = ({
  isHome = false,
  navigation,
  children = null,
  onOpenSettings,
  runDocumentCommandSafely,
}: LayersMainMenuProps) => {
  const update = useDesktopUpdateStatus();
  return (
    <>
      <Menu modal={false}>
        <LogoMenuTrigger showBadge={update?.showBadge ?? false} />
        <MenuPopup align="start" sideOffset={12}>
          {navigation}
          <MenuGroup>
            <MenuItem
              onClick={() => {
                runDocumentCommandSafely("new");
              }}
            >
              <NewFileIcon />
              New
              <MenuShortcut>⌘N</MenuShortcut>
            </MenuItem>
            <MenuItem
              onClick={() => {
                runDocumentCommandSafely("open");
              }}
            >
              <FolderOpenIcon />
              Open
              <MenuShortcut>⌘O</MenuShortcut>
            </MenuItem>
            <MenuItem
              onClick={() => {
                runDocumentCommandSafely("open-folder");
              }}
            >
              <FolderIcon />
              Open Folder...
            </MenuItem>
            {children}
            {!isHome && (
              <>
                <MenuItem
                  onClick={() => {
                    runDocumentCommandSafely("import-svg");
                  }}
                >
                  <ImportIcon />
                  Import SVG...
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    runDocumentCommandSafely("save");
                  }}
                >
                  <SaveIcon />
                  Save
                  <MenuShortcut>⌘S</MenuShortcut>
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    runDocumentCommandSafely("save-as");
                  }}
                >
                  <SaveIcon />
                  Save As...
                  <MenuShortcut>⇧⌘S</MenuShortcut>
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    runDocumentCommandSafely("save-folder");
                  }}
                >
                  <FolderIcon />
                  Save as Folder...
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    runDocumentCommandSafely("export");
                  }}
                >
                  <DownloadIcon />
                  Export
                  <MenuShortcut>⌥⇧⌘S</MenuShortcut>
                </MenuItem>
              </>
            )}{" "}
          </MenuGroup>
          {!isHome && <ExportTargetsMainMenuSection />}
          <MenuSeparator />
          <MenuGroup>
            <MenuItem onClick={() => onOpenSettings(true)}>
              <SettingsIcon />
              Settings
              <MenuShortcut>⌘,</MenuShortcut>
            </MenuItem>
            {update && <DesktopUpdateMenuItem update={update} />}
          </MenuGroup>
        </MenuPopup>
      </Menu>
      {update && <DesktopUpdateDialog update={update} />}
    </>
  );
};

const ExportTargetsMainMenuSection = () => {
  const { targets } = useExportTargets();
  const runExportTarget = useRunExportTarget();
  const targetFrameIds = useEditorValue((editor) =>
    getExportTargetFrameIds(editor, undefined, { allowSingleFallback: true })
  );

  if (targets.length === 0 || targetFrameIds.length === 0) {
    return null;
  }

  return (
    <>
      <MenuSeparator />
      <MenuGroup>
        {targets.map((target) => (
          <MenuItem
            key={target.id}
            onClick={() => runExportTarget(target, targetFrameIds)}
          >
            <SendIcon />
            {formatSendToTargetLabel(target.name, targetFrameIds.length)}
          </MenuItem>
        ))}
      </MenuGroup>
    </>
  );
};

const LogoMenuTrigger = ({ showBadge }: { showBadge: boolean }) => {
  return (
    <Button
      aria-label={showBadge ? "Open main menu, update ready" : "Open main menu"}
      className="studio-logo gap-0.5 px-1.5"
      render={<MenuTrigger />}
      size="toolbar"
      type="button"
      variant="ghost"
    >
      <span className="relative">
        <LogoMark />
        {showBadge && (
          <span
            aria-hidden="true"
            className="bg-info absolute -top-0.5 -right-0.5 size-2 rounded-full ring-2 ring-(--pane-surface)"
          />
        )}
      </span>
      <ChevronDownIcon className="size-3.5 opacity-70" strokeWidth={2.2} />
    </Button>
  );
};

const LogoMark = () => {
  return (
    <img
      alt=""
      aria-hidden="true"
      className="size-6"
      height="16"
      src={logoUrl}
      width="16"
    />
  );
};
