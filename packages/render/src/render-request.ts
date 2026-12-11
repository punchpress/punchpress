import type { ExportRegion } from "@punchpress/engine";
import type { PunchFontFace } from "@punchpress/punch-schema";

// A frame (artboard) by id or unique name, optionally cropped to a region
// relative to its top-left; a node's drawn bounds; or a document-space box.
export type RenderTarget =
  | { frame: string; region?: ExportRegion }
  | { node: string }
  | { region: ExportRegion };

export interface RenderRequest {
  // PunchPress editable `.svg` bytes/text, or a serialized snapshot document.
  document: Uint8Array | string;
  // PNG pixels-per-inch. Defaults to 72 × scale, as tldraw does.
  dpi?: number;
  fontFaces?: readonly PunchFontFace[];
  format: "png" | "svg";
  scale?: number;
  target: RenderTarget;
}

export interface RenderResult {
  bytes: Uint8Array;
  height: number;
  mimeType: "image/png" | "image/svg+xml";
  width: number;
}
