import type { Editor } from "@punchpress/engine";
import type { AgentIdentity } from "./agent-context";
import type { FetchImage } from "./edit/load-image";
import type { AgentFont } from "./edit/resolve-font";
import type { AgentSession } from "./session/agent-session";

export interface FrameImageRequest {
  // Preview only. Undefined preserves the frame, null clears the background.
  background?: string | null;
  frameId: string;
  // Frame-local box; whole frame when omitted.
  region?: { x: number; y: number; width: number; height: number };
  // Output pixels per document pixel.
  scale: number;
}

// How a host plugs into the agent tools (tldraw `TLAssetStore`-style hook):
// Electron implements it over the live renderer editor, Factory over its
// headless editor and pp-render. Optional members have built-in defaults.
export interface AgentHost {
  // The agent's session on a document. Omitted id = what the person has
  // open. The local host returns `createLocalAgentSession`.
  getSession(agent: AgentIdentity, documentId?: string): AgentSession;
  renderFrame(
    editor: Editor,
    request: FrameImageRequest
  ): Promise<{ png: Uint8Array; width: number; height: number }>;
  exportFrame(
    editor: Editor,
    request: {
      frameId: string;
      format: "png" | "svg";
      scale: number;
      to?: string;
    }
  ): Promise<{ location: string }>;
  listFonts?(editor: Editor): readonly AgentFont[];
  // False once the person closed or left this document; edits that awaited
  // an image or idle then fail instead of writing to it.
  isOpen?(editor: Editor): boolean;
  fetchImage?: FetchImage;
}
