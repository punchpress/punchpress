import type { FetchImage } from "./edit/load-image";
import type { AgentFont } from "./edit/resolve-font";
import type { AgentSession } from "./session/agent-session";

export interface AgentIdentity {
  id: string;
  name: string;
  // Cursor and shimmer color; derived from `id` when omitted.
  color?: string;
}

// What one tool call runs against: the agent's session on the document and
// the host's font list and network.
export interface AgentContext {
  session: AgentSession;
  fetchImage: FetchImage;
  fonts: readonly AgentFont[];
  isOpen: () => boolean;
}
