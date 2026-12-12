import type { ExportRegion } from "@punchpress/engine";
import type { PunchFontFace } from "@punchpress/punch-schema";

export type RenderTarget =
  | { frame: string; region?: ExportRegion }
  | { node: string }
  | { region: ExportRegion };

export interface RenderRequest {
  document: Uint8Array | string;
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
