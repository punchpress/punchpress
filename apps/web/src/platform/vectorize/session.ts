import type { Editor } from "@punchpress/engine";
import type { VectorizeOptions } from "@punchpress/vectorizer";
import { openImageJob } from "../image-tools/image-job";
import { requestArtwork } from "./hosted";
import type { TraceReply, TraceRequest, TracePreview } from "./protocol";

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
  let worker: Worker | undefined;
  let painting = false;
  let queued: Map<string, string> | undefined;
  let fetching = false;
  const job = openImageJob(editor, nodeId, (message) => {
    worker?.terminate();
    callbacks.error(message);
  });
  const cancel = () => {
    job.close();
    worker?.terminate();
  };
  const post = (request: TraceRequest) => {
    if (job.isClosed()) return;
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
    if (job.isClosed()) return;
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
        job.fail(data.message);
        break;
      case "result":
        if (!job.isCurrent()) return;
        cancel();
        try {
          if (editor.document.images.applyVectorization(nodeId, data.result)) {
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
    const source = await job.read();
    if (job.isClosed()) {
      source.bitmap.close();
      return;
    }
    worker = new Worker(new URL("./trace.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = receive;
    worker.onerror = () => job.fail("Could not run the vectorizer.");
    worker.onmessageerror = () => job.fail("Could not read the vector result.");
    try {
      post({ type: "trace", source, options });
    } finally {
      source.bitmap.close();
    }
  };
  const timer = setTimeout(() => {
    run().catch(() =>
      job.fail("Could not read this image. Try a PNG or JPEG.")
    );
  }, 120);
  return {
    request: async (image: Blob) => {
      if (job.isClosed() || fetching) return;
      fetching = true;
      try {
        const artwork = await requestArtwork(job, image, options);
        post({ type: "hosted", ...artwork });
      } catch (error) {
        job.fail(
          error instanceof Error ? error.message : "Could not trace this image."
        );
      } finally {
        fetching = false;
      }
    },
    apply: () => post({ type: "apply" }),
    cancel: () => {
      clearTimeout(timer);
      cancel();
    },
    paint,
  };
};
