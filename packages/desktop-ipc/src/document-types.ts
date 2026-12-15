export interface DesktopExportBatchFile {
  contents: ArrayBuffer;
  fileName: string;
}

export interface DesktopWriteExportBatchPayload {
  directory: string;
  files: readonly DesktopExportBatchFile[];
}

export type DesktopBinaryData = ArrayBuffer | Uint8Array;

export type DesktopImageMimeType = "image/jpeg" | "image/png";

export type DesktopSaveFormat = "design" | "jpg" | "png" | "svg";

export interface DesktopProjectFontFile {
  bytes: DesktopBinaryData;
  fileName: string;
  relativePath: string;
}

export interface DesktopDocumentFileResult {
  assets?: Record<string, DesktopBinaryData>;
  contents: ArrayBuffer | string;
  fileHandle: string | null;
  fileName: string;
  kind?: "image";
  mimeType?: string;
  projectFonts?: DesktopProjectFontFile[];
}

export interface DesktopOpenedImageResult extends DesktopDocumentFileResult {
  contents: ArrayBuffer;
  fileHandle: null;
  kind: "image";
  mimeType: DesktopImageMimeType;
}

export type DesktopOpenedFolderVisualFile =
  | { kind: "svg"; name: string; text: string }
  | {
      bytes: DesktopBinaryData;
      kind: "image";
      mimeType: DesktopImageMimeType;
      name: string;
    };

export interface DesktopOpenedFolderResult {
  assets: Record<string, DesktopBinaryData>;
  commentsJson: string | null;
  folderHandle: string;
  folderName: string;
  fonts: DesktopProjectFontFile[];
  kind: "folder";
  manifestJson: string | null;
  rootVisualFiles: DesktopOpenedFolderVisualFile[];
  svgFilesByName: Record<string, string>;
}

export type DesktopOpenedMultiFileItem =
  | {
      assets?: Record<string, DesktopBinaryData>;
      fonts?: DesktopProjectFontFile[];
      kind: "svg";
      name: string;
      text: string;
    }
  | {
      bytes: DesktopBinaryData;
      kind: "image";
      mimeType: DesktopImageMimeType;
      name: string;
    };

export interface DesktopOpenedMultiFileResult {
  files: DesktopOpenedMultiFileItem[];
  kind: "multi-file";
  title: string;
}

export type DesktopOpenedItem =
  | DesktopDocumentFileResult
  | DesktopOpenedFolderResult
  | DesktopOpenedMultiFileResult;

export interface DesktopWorkspaceWriteFileEntry {
  bytes?: DesktopBinaryData;
  relativePath: string;
  text?: string;
}

export interface DesktopSaveDocumentPayload {
  contents: ArrayBuffer | Uint8Array | string;
  defaultFileName: string;
  directoryPath?: string | null;
  fileHandle?: string | null;
}

export interface DesktopSaveFileResult {
  canceled: boolean;
  fileHandle: string | null;
  fileName: string | null;
}

export interface DesktopSaveFolderPayload {
  defaultFolderName: string;
  files: DesktopWorkspaceWriteFileEntry[];
  folderPath?: string | null;
}

export interface DesktopSaveFolderResult {
  canceled: boolean;
  folderHandle: string | null;
  folderName: string | null;
}

export interface DesktopChooseSavePathPayload {
  defaultBaseName: string;
  directoryPath?: string | null;
  formats: DesktopSaveFormat[];
}

export interface DesktopChooseSavePathResult {
  fileName: string;
  filePath: string;
  format: DesktopSaveFormat;
}

export interface DesktopWriteSavedFilePayload {
  contents: ArrayBuffer | Uint8Array | string;
  filePath: string;
}

export interface DesktopRecentDocument {
  fileName: string;
  filePath: string;
  lastOpenedAt: string;
}

export interface DesktopLocalFont {
  family: string;
  fullName: string;
  id: string;
  postscriptName: string;
  style: string;
}
