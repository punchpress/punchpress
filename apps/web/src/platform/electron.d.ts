import type { Editor } from "@punchpress/engine";
import type {
  DesktopAppMenuState,
  DesktopEditorCommand,
} from "./desktop-menu/desktop-native-menu-types";

export interface DesktopProjectFontFile {
  bytes: ArrayBuffer | Uint8Array;
  fileName: string;
  relativePath: string;
}

export interface DesktopDocumentFileResult {
  assets?: Record<string, ArrayBuffer | Uint8Array>;
  contents: ArrayBuffer | string;
  fileHandle: string | null;
  fileName: string;
  // PNG/JPG opens arrive as `image` and become a new untitled document.
  kind?: "image";
  mimeType?: string;
  projectFonts?: DesktopProjectFontFile[];
}

export interface DesktopOpenedFolderResult {
  assets: Record<string, ArrayBuffer | Uint8Array>;
  commentsJson: string | null;
  folderHandle: string;
  folderName: string;
  fonts: DesktopProjectFontFile[];
  kind: "folder";
  manifestJson: string | null;
  rootVisualFiles: Array<
    | { kind: "svg"; name: string; text: string }
    | {
        bytes: ArrayBuffer | Uint8Array;
        kind: "image";
        mimeType: "image/jpeg" | "image/png";
        name: string;
      }
  >;
  svgFilesByName: Record<string, string>;
}

export type DesktopOpenedMultiFileItem =
  | {
      assets?: Record<string, ArrayBuffer | Uint8Array>;
      fonts?: DesktopProjectFontFile[];
      kind: "svg";
      name: string;
      text: string;
    }
  | {
      bytes: ArrayBuffer | Uint8Array;
      kind: "image";
      mimeType: "image/jpeg" | "image/png";
      name: string;
    };

export interface DesktopOpenedMultiFileResult {
  files: DesktopOpenedMultiFileItem[];
  kind: "multi-file";
  title: string;
}

export interface DesktopExportTarget {
  command: string;
  id: string;
  includePng: boolean;
  includeSvg: boolean;
  name: string;
}

export interface DesktopExportTargetInput {
  command: string;
  id?: string;
  includePng: boolean;
  includeSvg: boolean;
  name: string;
}

export interface DesktopExportTargetRunResult {
  exitCode: number;
  message: string;
  ok: boolean;
  url?: string;
}

export interface DesktopSaveFolderResult {
  canceled: boolean;
  folderHandle: string | null;
  folderName: string | null;
}

export interface DesktopRecentDocument {
  fileName: string;
  filePath: string;
  lastOpenedAt: string;
}

export interface DesktopSaveFileResult {
  canceled: boolean;
  fileHandle: string | null;
  fileName: string | null;
}

export type DesktopUpdateStatus =
  | { phase: "idle" }
  | { phase: "checking"; initiation: "automatic" | "manual" }
  | {
      phase: "downloading";
      initiation: "automatic" | "manual";
      percent: number;
      version: string | null;
    }
  | { phase: "ready"; version: string | null }
  | { phase: "up-to-date" }
  | { phase: "error" };

export interface DesktopLocalFont {
  family: string;
  fullName: string;
  id: string;
  postscriptName: string;
  style: string;
}

export type DesktopAgentId =
  | "claude-code"
  | "codex"
  | "cursor"
  | "opencode"
  | "antigravity"
  | "copilot"
  | "vscode";

export type DesktopAgentConfigState =
  | { kind: "absent" }
  | { kind: "added"; current: boolean }
  | { kind: "unreadable"; message: string }
  | { kind: "invalid"; message: string };

export interface DesktopAgentStatus {
  config: DesktopAgentConfigState;
  configPath: string;
  connectedClients: string[];
  fallback:
    | { kind: "command"; text: string }
    | { kind: "snippet"; container: string; text: string };
  id: DesktopAgentId;
  installed: boolean;
  name: string;
}

export interface DesktopAgentSetupSnapshot {
  agents: DesktopAgentStatus[];
  otherClients: string[];
  url: string;
}

export type DesktopAgentEditResult =
  | { ok: true }
  | { ok: false; message: string };

type AgentBridgeRequest =
  | { kind: "config" }
  | {
      kind: "call";
      agent: { id: string; name: string };
      name: string;
      args: unknown;
    }
  | { kind: "session-closed"; agent: { id: string; name: string } };

declare global {
  interface Window {
    __PUNCHPRESS_EDITOR__?: Editor;
    electron?: {
      agents?: {
        add: (agentId: DesktopAgentId) => Promise<DesktopAgentEditResult>;
        getStatus: () => Promise<DesktopAgentSetupSnapshot>;
        onChange: (callback: () => void) => () => void;
        remove: (agentId: DesktopAgentId) => Promise<DesktopAgentEditResult>;
      };
      agentTools?: {
        onRequest: (
          callback: (requestId: string, request: AgentBridgeRequest) => void
        ) => () => void;
        reply: (
          requestId: string,
          reply: { ok: boolean; value?: unknown; error?: string }
        ) => void;
        writeExport: (payload: {
          bytes: Uint8Array;
          fileName: string;
          folder?: string;
        }) => Promise<string>;
      };
      appMenu?: {
        updateState: (state: DesktopAppMenuState) => void;
      };
      assets?: {
        isSearchAvailable: boolean;
      };
      documentCommands?: {
        markReady: () => void;
        onCommand: (
          callback: (
            command:
              | "export"
              | "import-svg"
              | "new"
              | "open"
              | "open-folder"
              | "save"
              | "save-as"
              | "save-folder"
          ) => void
        ) => () => void;
        onOpenDocument: (
          callback: (
            openedDocument:
              | DesktopDocumentFileResult
              | DesktopOpenedFolderResult
              | DesktopOpenedMultiFileResult
          ) => void
        ) => () => void;
        onRecentDocumentsChanged: (callback: () => void) => () => void;
        onBeforeClose: (callback: (requestId: number) => void) => () => void;
        respondBeforeClose: (requestId: number, shouldClose: boolean) => void;
      };
      editorCommands?: {
        onCommand: (
          callback: (command: DesktopEditorCommand) => void
        ) => () => void;
      };
      exportTargets?: {
        delete: (targetId: string) => Promise<DesktopExportTarget[]>;
        list: () => Promise<DesktopExportTarget[]>;
        onChange: (callback: () => void) => () => void;
        openUrl: (url: string) => Promise<boolean>;
        run: (payload: {
          files: Array<{
            bytes?: ArrayBuffer;
            relativePath: string;
            text?: string;
          }>;
          frameCount: number;
          targetId: string;
        }) => Promise<DesktopExportTargetRunResult>;
        save: (
          target: DesktopExportTargetInput
        ) => Promise<DesktopExportTarget[]>;
      };
      updaterCommands?: {
        getStatus: () => Promise<DesktopUpdateStatus>;
        onStatusChange: (
          callback: (status: DesktopUpdateStatus) => void
        ) => () => void;
        restartToUpdate: () => Promise<void>;
      };
      documentFiles?: {
        openDocument: () => Promise<
          DesktopDocumentFileResult | DesktopOpenedMultiFileResult | null
        >;
        openFolder: () => Promise<DesktopOpenedFolderResult | null>;
        openSvg: () => Promise<DesktopDocumentFileResult | null>;
        openRecentDocument: (
          filePath: string
        ) => Promise<
          DesktopDocumentFileResult | DesktopOpenedFolderResult | null
        >;
        saveDocument: (payload: {
          contents: ArrayBuffer | string;
          directoryPath?: string | null;
          defaultFileName: string;
          fileHandle?: string | null;
        }) => Promise<DesktopSaveFileResult>;
        saveFolder: (payload: {
          defaultFolderName: string;
          files: Array<{
            bytes?: ArrayBuffer;
            relativePath: string;
            text?: string;
          }>;
          folderPath?: string | null;
        }) => Promise<DesktopSaveFolderResult>;
        chooseSavePath: (payload: {
          defaultBaseName: string;
          directoryPath?: string | null;
          formats: Array<"jpg" | "png" | "svg">;
        }) => Promise<{
          fileName: string;
          filePath: string;
          format: "jpg" | "png" | "svg";
        } | null>;
        writeSavedFile: (payload: {
          contents: ArrayBuffer | string;
          filePath: string;
        }) => Promise<void>;
        getRecentDocuments: () => Promise<DesktopRecentDocument[]>;
        clearRecentDocuments: () => Promise<void>;
      };
      localFonts?: {
        listFonts: () => Promise<DesktopLocalFont[]>;
        readFont: (fontId: string) => Promise<ArrayBuffer | Uint8Array | null>;
      };
      versions?: {
        chrome: string;
        electron: string;
        node: string;
      };
    };
  }
}
