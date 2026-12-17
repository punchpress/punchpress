import type { Editor } from "@punchpress/engine";
import type { VectorizeOptions } from "@punchpress/vectorizer";
import type { TraceReply, TraceRequest, TracePreview } from "./protocol";
import { readTraceSource } from "./trace-source";

interface TraceCallbacks {
  original: (image: Blob) => void;
  preview: (preview: TracePreview) => void;
  applied: () => void;
  error: (message: string) => void;
}

export const startTrace = (
  editor: Editor,
  nodeId: string,
  options: VectorizeOptions,
  callbacks: TraceCallbacks
) => {
  const node = editor.nodes.get(nodeId);
  let worker: Worker | undefined;
  let unsubscribe: (() => void) | undefined;
  let painting = false;
  let queued: Map<string, string> | undefined;
  let closed = false;
  const cancel = () => {
    if (closed) return;
    closed = true;
    worker?.terminate();
    unsubscribe?.();
  };
  const fail = (message: string) => {
    if (closed) return;
    cancel();
    callbacks.error(message);
  };
  const changed = () =>
    fail("The image changed. Restart the trace to use the latest pixels.");
  const post = (request: TraceRequest) => {
    if (closed) return;
    worker?.postMessage(
      request,
      request.type === "trace" ? [request.source.bitmap] : []
    );
  };
  const paint = (edits: Map<string, string>) => {
    if (painting) {
      queued = edits;
      return;
    }
    painting = true;
    post({ type: "paint", edits });
  };
  const receive = ({ data }: MessageEvent<TraceReply>) => {
    if (closed) return;
    switch (data.type) {
      case "original":
        callbacks.original(data.image);
        break;
      case "preview":
        painting = false;
        if (queued) {
          paint(queued);
          queued = undefined;
        } else {
          callbacks.preview(data.preview);
        }
        break;
      case "error":
        fail(data.message);
        break;
      case "result":
        if (editor.nodes.get(nodeId) !== node) {
          changed();
          return;
        }
        cancel();
        try {
          if (editor.document.applyVectorization(nodeId, data.result)) {
            callbacks.applied();
          } else {
            callbacks.error("This layer can no longer be vectorized.");
          }
        } catch (error) {
          callbacks.error(
            error instanceof Error
              ? error.message
              : "Could not apply the trace."
          );
        }
        break;
      default:
        break;
    }
  };
  const run = async () => {
    if (node?.type !== "image") {
      changed();
      return;
    }
    worker = new Worker(new URL("./trace.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = receive;
    worker.onerror = () => fail("Could not run the vectorizer.");
    worker.onmessageerror = () => fail("Could not read the vector result.");
    unsubscribe = editor.rasterSurface?.subscribePresentation?.(
      nodeId,
      changed
    );
    const source = await readTraceSource(editor, node);
    try {
      post({ type: "trace", source, options });
    } finally {
      source.bitmap.close();
    }
  };
  const timer = setTimeout(() => {
    run().catch(() => fail("Could not read this image. Try a PNG or JPEG."));
  }, 120);
  return {
    apply: () => post({ type: "apply" }),
    cancel: () => {
      clearTimeout(timer);
      cancel();
    },
    paint,
  };
};
