import type { Editor } from "@punchpress/engine";

// What an agent shows the room: where its cursor is, what it holds, and
// which frames shimmer as "<agent> is working".
export interface AgentPresence {
  cursor: { x: number; y: number } | null;
  selectedNodeIds: string[];
  workingNodeIds: string[];
}

// One agent's handle on one document. The local host writes straight into
// the live editor; a room peer writes into its own editor and pushes.
export interface AgentSession {
  editor: Editor;
  // Every agent write. Never on the person's undo stack.
  commit(write: () => void): void;
  // Resolves once the last commit is durable where peers read it (a room
  // peer: the room answered the push). Omitted: commits land synchronously.
  settle?(): Promise<void>;
  setPresence(presence: AgentPresence | null): void;
  // What "this" / "the selected" means: the person's selection, not the
  // agent's own.
  getPersonSelection(): string[];
}
