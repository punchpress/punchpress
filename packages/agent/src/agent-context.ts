import type { Editor } from "@punchpress/engine";
import type { AgentFont } from "./edit/resolve-font";
import type { FetchImage } from "./edit/load-image";

export interface AgentIdentity {
  id: string;
  name: string;
}

// What one tool call runs against: the document, who is asking, and the
// host's font list and network.
export interface AgentContext {
  agent: AgentIdentity;
  editor: Editor;
  fetchImage: FetchImage;
  fonts: readonly AgentFont[];
  isOpen: () => boolean;
}
