import type { DesktopWorkspaceWriteFileEntry } from "./document-types";

export type DesktopAgentId =
  | "antigravity"
  | "claude-code"
  | "codex"
  | "copilot"
  | "cursor"
  | "opencode"
  | "vscode";

export type DesktopAgentConfigState =
  | { kind: "absent" }
  | { current: boolean; kind: "added" }
  | { kind: "unreadable"; message: string }
  | { kind: "invalid"; message: string };

export type DesktopAgentFallback =
  | { kind: "command"; text: string }
  | { container: string; kind: "snippet"; text: string };

export interface DesktopAgentStatus {
  config: DesktopAgentConfigState;
  configPath: string;
  connectedClients: string[];
  fallback: DesktopAgentFallback;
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
  | { message: string; ok: false };

export interface DesktopAgentIdentity {
  id: string;
  name: string;
}

export interface DesktopAgentConfig {
  instructions: string;
  tools: {
    name: string;
    description: string;
    inputSchema: { type: "object" };
    timeoutMs?: number;
  }[];
}

export type DesktopAgentBridgeRequest =
  | { kind: "config" }
  | {
      agent: DesktopAgentIdentity;
      args: unknown;
      kind: "call";
      name: string;
    }
  | { agent: DesktopAgentIdentity; kind: "session-closed" };

export interface DesktopAgentToolReply {
  error?: string;
  ok: boolean;
  value?: unknown;
}

export interface DesktopAgentWriteExportPayload {
  bytes: Uint8Array;
  fileName: string;
  folder?: string;
}

interface SendOptions {
  folder?: string;
  output?: "design" | "proof" | "print" | "vector";
}

export interface DesktopExportTarget extends SendOptions {
  command: string;
  id: string;
  includePng: boolean;
  includeSvg: boolean;
  name: string;
}

export interface DesktopExportTargetInput extends SendOptions {
  command: string;
  id?: string;
  includePng: boolean;
  includeSvg: boolean;
  name: string;
}

export interface DesktopExportTargetRunPayload {
  files: DesktopWorkspaceWriteFileEntry[];
  frameCount: number;
  targetId: string;
}

export interface DesktopExportTargetRunResult {
  exitCode: number;
  message: string;
  ok: boolean;
  url?: string;
}

export type DesktopUpdateStatus =
  | { phase: "idle" }
  | { initiation: "automatic" | "manual"; phase: "checking" }
  | {
      initiation: "automatic" | "manual";
      percent: number;
      phase: "downloading";
      version: string | null;
    }
  | { phase: "ready"; version: string | null; notes: string | null }
  | { phase: "up-to-date" }
  | { phase: "error" };

export interface DesktopRuntimeVersions {
  chrome: string;
  electron: string;
  node: string;
}

export interface DesktopExportTargetsBridge {
  chooseFolder: () => Promise<string | null>;
  reveal: (targetId: string) => Promise<boolean>;
  delete: (targetId: string) => Promise<DesktopExportTarget[]>;
  list: () => Promise<DesktopExportTarget[]>;
  onChange: (callback: () => void) => () => void;
  openUrl: (url: string) => Promise<boolean>;
  run: (
    payload: DesktopExportTargetRunPayload
  ) => Promise<DesktopExportTargetRunResult>;
  save: (target: DesktopExportTargetInput) => Promise<DesktopExportTarget[]>;
}
