import type { Editor } from "@punchpress/engine";
import type { LocalFontDescriptor } from "@punchpress/punch-schema";
import type { PunchDocumentHandle } from "@/platform/web-document-files";
import type { NewFileTabRequest } from "@/workspace/workspace-context";

export interface DocumentTabSummary {
  baseName: string;
  editor: Editor;
  fileHandle: PunchDocumentHandle;
  id: string;
  isActive?: boolean;
  isClosable?: boolean;
  isDirty: boolean;
  kind: "file" | "scratchpad";
  storageKind: "design" | "folder" | "svg";
  title: string;
}

export interface DocumentOpenResolution {
  catalogState?: string;
  editor?: Editor;
  empty?: boolean;
  externalVisualEdits?: unknown[];
  folderName?: string;
  missingFonts?: LocalFontDescriptor[];
  shadowRecovery?: Parameters<
    typeof import("@punchpress/engine").restoreFromShadowRecoverySnapshot
  >[0];
  strippedSvgSource?: string;
}

export interface OpenedDocumentAssets {
  assets?: Record<string, Uint8Array>;
}

export type UpdateTabIdentity = (
  tabId: string,
  identity: {
    baseName: string | null;
    fileHandle: PunchDocumentHandle;
    storageKind?: "design" | "folder" | "svg";
  }
) => void;

export type NewFileRequest = NewFileTabRequest;

export interface DocumentCommandsWorkspace {
  activeTab: DocumentTabSummary;
  closeTab: (tabId: string) => void;
  createNewFileTab: (request: NewFileRequest) => void;
  focusTab: (tabId: string) => void;
  openDocumentTab: (
    openedDocument: unknown
  ) => Promise<DocumentOpenResolution | undefined>;
  openFolderTab: (
    openedFolder: unknown
  ) => Promise<DocumentOpenResolution | undefined>;
  openImageTab: (openedImage: unknown) => Promise<unknown>;
  openMultiFileTab: (
    openedFiles: unknown
  ) => Promise<DocumentOpenResolution | undefined>;
  tabs: DocumentTabSummary[];
  updateTabFileIdentity: UpdateTabIdentity;
}
