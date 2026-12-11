import {
  ChevronDownIcon,
  DownloadIcon,
  FileInputIcon,
  FilePlus2Icon,
  FolderIcon,
  FolderOpenIcon,
  SaveIcon,
} from "lucide-react";
import logoUrl from "@/assets/logo.svg";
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

export const LayersMainMenu = ({
  children,
  onOpenSettings,
  runDocumentCommandSafely,
}) => {
  return (
    <Menu modal={false}>
      <LogoMenuTrigger />
      <MenuPopup align="start" sideOffset={12}>
        <MenuGroup>
          <MenuItem
            onClick={() => {
              runDocumentCommandSafely("new");
            }}
          >
            <FilePlus2Icon />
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
          <MenuItem
            onClick={() => {
              runDocumentCommandSafely("import-svg");
            }}
          >
            <FileInputIcon />
            Import SVG...
          </MenuItem>
          {children}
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
            <MenuShortcut>⌘E</MenuShortcut>
          </MenuItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuGroup>
          <MenuItem onClick={() => onOpenSettings(true)}>Settings</MenuItem>
        </MenuGroup>
      </MenuPopup>
    </Menu>
  );
};

const LogoMenuTrigger = () => {
  return (
    <Button
      aria-label="Open main menu"
      className="gap-1 px-1.5"
      render={<MenuTrigger />}
      size="toolbar"
      type="button"
      variant="ghost"
    >
      <LogoMark />
      <ChevronDownIcon className="size-3.5 opacity-70" strokeWidth={2.2} />
    </Button>
  );
};

const LogoMark = () => {
  return (
    <img
      alt=""
      aria-hidden="true"
      className="size-4"
      height="16"
      src={logoUrl}
      width="16"
    />
  );
};
