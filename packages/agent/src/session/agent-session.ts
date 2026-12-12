import type { Editor } from "@punchpress/engine";

export interface AgentPresence {
  cursor: { x: number; y: number } | null;
  selectedNodeIds: string[];
  workingNodeIds: string[];
}

export interface AgentSession {
  editor: Editor;
  commit(write: () => void): void;
  settle?(): Promise<void>;
  setPresence(presence: AgentPresence | null): void;
  getPersonSelection(): string[];
}
