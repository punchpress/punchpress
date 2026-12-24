import type { Editor, NodeRenderGeometry } from "@punchpress/engine";
import type { AgentIdentity } from "./agent-context";
import type { FetchImage } from "./edit/load-image";
import type { AgentFont } from "./edit/resolve-font";
import type { AgentSession } from "./session/agent-session";
import type { AgentImageTools } from "./tools/image-tools";

export interface FrameImageRequest {
  background?: string | null;
  frameId: string;
  region?: { x: number; y: number; width: number; height: number };
  scale: number;
}

export interface FontPreviewRequest {
  background: string;
  fill: string;
  samples: { label: string; geometry?: NodeRenderGeometry; error?: string }[];
}

export interface AgentHost {
  renderFontPreview?(request: FontPreviewRequest): Promise<Uint8Array>;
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
  isOpen?(editor: Editor): boolean;
  fetchImage?: FetchImage;
  imageTools?: AgentImageTools;
}
