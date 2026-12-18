import type { DESKTOP_INVOKE_CHANNELS } from "./channels";
interface TraceUpload {
  id: string;
  png: Uint8Array;
  options: {
    mode?: string;
    colors?: number;
    detail?: string;
    threshold?: number;
    background?: string;
  };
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
