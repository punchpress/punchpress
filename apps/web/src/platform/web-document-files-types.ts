import type {
  DesktopDocumentFileResult,
  DesktopOpenedImageResult,
  DesktopOpenedItem,
  DesktopProjectFontFile,
} from "@punchpress/desktop-ipc";
import type {
  OpenedFolderFontFile,
  OpenedMultiFileCanvas,
} from "@punchpress/engine";
import type { OpenedFolderWorkspace } from "./web-folder-workspace";

export type PunchDocumentHandle =
  | FileSystemDirectoryHandle
  | FileSystemFileHandle
  | string
  | null;

export interface PunchOpenedDocumentFile {
  assets?: Record<string, Uint8Array>;
  contents: string | ArrayBuffer;
  fileHandle: PunchDocumentHandle;
  fileName: string;
  kind?: "document";
  projectFonts?: OpenedFolderFontFile[];
}

export interface PunchRecentDocument {
  fileHandle?: FileSystemFileHandle | null;
  fileName: string;
  filePath: string | null;
  id: string;
  lastOpenedAt: string;
}

export interface DocumentSaveResult {
  canceled: boolean;
  fileHandle: PunchDocumentHandle;
  fileName: string | null;
}

export interface PunchOpenedMultiFileCanvas extends OpenedMultiFileCanvas {
  kind: "multi-file";
}

export type RawOpenedDocumentFile = Omit<
  DesktopDocumentFileResult,
  "fileHandle" | "kind"
> & {
  fileHandle: PunchDocumentHandle;
  kind?: "document" | "image";
  projectFonts?: DesktopProjectFontFile[];
};

export type RawOpenedDocument =
  | DesktopOpenedItem
  | DesktopOpenedImageResult
  | RawOpenedDocumentFile;

export type NormalizedDesktopDocument =
  | OpenedFolderWorkspace
  | DesktopOpenedImageResult
  | PunchOpenedDocumentFile
  | PunchOpenedMultiFileCanvas;
