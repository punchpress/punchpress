import type {
  DesktopOpenedFolderResult,
  DesktopOpenedMultiFileResult,
} from "@punchpress/desktop-ipc";
import type { Editor } from "@punchpress/engine";
import type {
  PunchDocumentHandle,
  PunchOpenedDocumentFile,
  PunchOpenedMultiFileCanvas,
} from "@/platform/web-document-files";
import type { OpenedFolderWorkspace } from "@/platform/web-folder-workspace";
import type { OpenedImage } from "./create-image-document-editor";
import type { NewFileTabRequest } from "./workspace-context";

export type WorkspaceTabKind = "file" | "room" | "scratchpad";
export type WorkspaceStorageKind = "design" | "folder" | "svg";

export interface WorkspaceTab {
  baseName: string;
  editor: Editor;
  fileHandle: PunchDocumentHandle;
  fileKey: string | null;
  id: string;
  kind: WorkspaceTabKind;
  storageKind: WorkspaceStorageKind;
}

export interface WorkspaceTabSummary {
  baseName: string;
  editor: Editor;
  fileHandle: PunchDocumentHandle;
  id: string;
  isActive: boolean;
  isClosable: boolean;
  isDirty: boolean;
  kind: WorkspaceTabKind;
  storageKind: WorkspaceStorageKind;
  title: string;
}

export interface WorkspaceActiveTabSummary {
  baseName: string;
  editor: Editor;
  fileHandle: PunchDocumentHandle;
  id: string;
  isDirty: boolean;
  kind: WorkspaceTabKind;
  storageKind: WorkspaceStorageKind;
  title: string;
}

export interface WorkspaceFileIdentityUpdate {
  baseName?: string | null;
  fileHandle?: PunchDocumentHandle;
  storageKind?: WorkspaceStorageKind;
}

export interface WorkspaceContextValue {
  activeEditor: Editor;
  isHome: boolean;
  activeTab: WorkspaceActiveTabSummary;
  closeTab: (tabId: string) => void;
  createNewFileTab: (request?: NewFileTabRequest) => void;
  focusTab: (tabId: string) => void;
  getTabs: () => readonly WorkspaceTab[];
  openDocumentTab: (
    openedDocument: PunchOpenedDocumentFile,
    options?: { background?: boolean }
  ) => Promise<Record<string, unknown> & { tabId: string }>;
  openFolderTab: (
    openedFolder: DesktopOpenedFolderResult | OpenedFolderWorkspace
  ) => Promise<Record<string, unknown>>;
  openImageTab: (openedImage: OpenedImage) => Promise<void>;
  openMultiFileTab: (
    openedMultiFile: DesktopOpenedMultiFileResult | PunchOpenedMultiFileCanvas
  ) => Promise<Record<string, unknown>>;
  roomEditor: Editor | null;
  tabs: WorkspaceTabSummary[];
  updateActiveFileIdentity: (identity: WorkspaceFileIdentityUpdate) => void;
  updateTabFileIdentity: (
    tabId: string,
    identity: WorkspaceFileIdentityUpdate
  ) => void;
}
