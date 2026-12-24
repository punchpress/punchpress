import type { DESKTOP_INVOKE_CHANNELS } from "./channels";

export const IMAGE_UPLOAD_LIMIT_BYTES = 20 * 1024 * 1024 - 4096;

export interface DesktopVectorizeOptions {
  mode?: "auto" | "flat" | "ink";
  colors?: number;
  detail?: "smooth" | "balanced" | "fine";
  threshold?: number;
  background?: "keep" | "remove" | "knockout";
  finish?: "print" | "preserve" | "solid" | "illustrated" | "halftone";
  dotSpacing?: number;
  dotAngle?: number;
}

export type DesktopImageToolRequest =
  | { tool: "vectorize"; png: Uint8Array; options: DesktopVectorizeOptions }
  | { tool: "remove-background"; png: Uint8Array }
  | { tool: "analyze"; png: Uint8Array; original?: Uint8Array }
  | { tool: "inspect"; png: Uint8Array; original?: Uint8Array };

export type DesktopImageTool = DesktopImageToolRequest["tool"];

export type DesktopImageToolReply =
  | { error: string }
  | { json: string }
  | { png: Uint8Array }
  | { opened: true };

type ImageToolUpload = DesktopImageToolRequest & { id: string };

export interface ImageToolsContract {
  [DESKTOP_INVOKE_CHANNELS.imageToolsConfigured]: { args: []; result: boolean };
  [DESKTOP_INVOKE_CHANNELS.imageToolsSave]: {
    args: [key: string | null];
    result: boolean;
  };
  [DESKTOP_INVOKE_CHANNELS.imageToolsRun]: {
    args: [upload: ImageToolUpload];
    result: DesktopImageToolReply;
  };
  [DESKTOP_INVOKE_CHANNELS.imageToolsCancel]: {
    args: [id: string];
    result: void;
  };
}

export interface ImageToolsBridge {
  imageTools: {
    configured: () => Promise<boolean>;
    save: (key: string | null) => Promise<boolean>;
    run: (upload: ImageToolUpload) => Promise<DesktopImageToolReply>;
    cancel: (id: string) => Promise<void>;
  };
}
