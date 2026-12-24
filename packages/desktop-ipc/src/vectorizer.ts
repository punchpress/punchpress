import type { DESKTOP_INVOKE_CHANNELS } from "./channels";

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

interface TraceUpload {
  id: string;
  png: Uint8Array;
  options: DesktopVectorizeOptions;
}

type TraceResponse = { error: string } | { json: string };
export interface VectorizerContract {
  [DESKTOP_INVOKE_CHANNELS.vectorizerConfigured]: { args: []; result: boolean };
  [DESKTOP_INVOKE_CHANNELS.vectorizerSave]: {
    args: [key: string | null];
    result: boolean;
  };
  [DESKTOP_INVOKE_CHANNELS.vectorizerTrace]: {
    args: [upload: TraceUpload];
    result: TraceResponse;
  };
  [DESKTOP_INVOKE_CHANNELS.vectorizerCancel]: {
    args: [id: string];
    result: void;
  };
}
export interface VectorizerBridge {
  vectorizer: {
    configured: () => Promise<boolean>;
    save: (key: string | null) => Promise<boolean>;
    trace: (upload: TraceUpload) => Promise<TraceResponse>;
    cancel: (id: string) => Promise<void>;
  };
}
