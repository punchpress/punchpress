import type { FetchImage, ReadImageFile } from "./edit/load-image";
import type { AgentFont } from "./edit/resolve-font";
import type { AgentSession } from "./session/agent-session";

export interface AgentIdentity {
  id: string;
  name: string;
  color?: string;
}

export interface AgentContext {
  session: AgentSession;
  fetchImage: FetchImage;
  readImageFile?: ReadImageFile;
  fonts: readonly AgentFont[];
  isOpen: () => boolean;
}
