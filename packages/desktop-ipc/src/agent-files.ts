import type { DESKTOP_INVOKE_CHANNELS } from "./channels";
import type { DesktopDocumentFileResult } from "./document-types";

export interface DesktopAgentOpenDocumentPayload {
  blank?: Uint8Array;
  openPaths: readonly string[];
  path: string;
}

export type DesktopAgentOpenDocumentResult =
  | { document: DesktopDocumentFileResult; kind: "read" }
  | { kind: "already-open"; path: string };

export interface DesktopAgentWriteExportPayload {
  bytes: Uint8Array;
  fileName: string;
  folder?: string;
}

export interface AgentFilesContract {
  [DESKTOP_INVOKE_CHANNELS.agentOpenDocument]: {
    args: [payload: DesktopAgentOpenDocumentPayload];
    result: DesktopAgentOpenDocumentResult;
  };
  [DESKTOP_INVOKE_CHANNELS.agentReadImage]: {
    args: [filePath: string];
    result: Uint8Array;
  };
  [DESKTOP_INVOKE_CHANNELS.agentWriteExport]: {
    args: [payload: DesktopAgentWriteExportPayload];
    result: string;
  };
}

export interface DesktopAgentFilesBridge {
  openDocument: (
    payload: DesktopAgentOpenDocumentPayload
  ) => Promise<DesktopAgentOpenDocumentResult>;
  readImage: (filePath: string) => Promise<Uint8Array>;
  writeExport: (payload: DesktopAgentWriteExportPayload) => Promise<string>;
}
