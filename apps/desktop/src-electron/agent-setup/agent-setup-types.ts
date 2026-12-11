export type AgentId =
  | "claude-code"
  | "codex"
  | "cursor"
  | "opencode"
  | "antigravity"
  | "copilot"
  | "vscode";

export type AgentConfigState =
  | { kind: "absent" }
  | { kind: "added"; current: boolean }
  | { kind: "unreadable"; message: string }
  | { kind: "invalid"; message: string };

export type AgentFallback =
  | { kind: "command"; text: string }
  | { kind: "snippet"; container: string; text: string };

export interface AgentStatus {
  config: AgentConfigState;
  configPath: string;
  connectedClients: string[];
  fallback: AgentFallback;
  id: AgentId;
  installed: boolean;
  name: string;
}

export interface AgentSetupSnapshot {
  agents: AgentStatus[];
  otherClients: string[];
  url: string;
}

export type AgentEditResult = { ok: true } | { ok: false; message: string };
