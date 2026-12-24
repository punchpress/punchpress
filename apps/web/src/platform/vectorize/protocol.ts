import type { Vectorization, VectorizeOptions } from "@punchpress/vectorizer";
import type { ImageSource } from "../image-tools/image-source";

export type TraceRequest =
  | { type: "trace"; source: ImageSource; options: VectorizeOptions }
  | { type: "hosted"; result: Vectorization; flattened: boolean }
  | { type: "paint"; edits: Map<string, string> }
  | { type: "apply" };

export interface TracePreview {
  flattened: boolean;
  inks: string[];
  svg: Blob;
  anchors: number;
  contours: number;
  width: number;
  height: number;
}

export type TraceReply =
  | { type: "original"; image: Blob }
  | { type: "preview"; preview: TracePreview }
  | { type: "result"; result: Vectorization }
  | { type: "error"; message: string };
