import type { VectorizeOptions } from "@punchpress/vectorizer";
import { useEffect, useEffectEvent, useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { traceOptions } from "./finish";
import { isHosted } from "./hosted";
import type { TracePreview } from "./protocol";
import { startTrace } from "./session";

export const useVectorization = (nodeId: string, onClose: () => void) => {
  const editor = useEditor();
  const [options, setOptions] = useState<VectorizeOptions>({ finish: "print" });
  const [preview, setPreview] = useState<TracePreview>();
  const [original, setOriginal] = useState<Blob>();
  const [error, setError] = useState("");
  const [edits, setEdits] = useState(new Map<string, string>());
  const [requested, setRequested] = useState(false);
  const [applying, setApplying] = useState(false);
  const [painting, setPainting] = useState(false);
  const [session, setSession] = useState<ReturnType<typeof startTrace>>();
  const applied = useEffectEvent(onClose);

  useEffect(() => {
    const trace = startTrace(editor, nodeId, traceOptions(options), {
      original: setOriginal,
      preview: (next) => {
        setPreview(next);
        setPainting(false);
      },
      error: (message) => {
        setError(message);
        setPainting(false);
        setApplying(false);
      },
      applied,
    });
    setSession(trace);
    return trace.cancel;
  }, [editor, nodeId, options]);

  const update = (patch: VectorizeOptions) => {
    session?.cancel();
    setRequested(false);
    setOriginal(undefined);
    setOptions({ ...options, ...patch });
    setError("");
    setEdits(new Map());
    setPainting(false);
    setPreview(undefined);
  };
  const paint = (next: Map<string, string>) => {
    setEdits(next);
    setPainting(true);
    session?.paint(next);
  };
  const canApply = Boolean(preview && !error && !painting && !applying);
  return {
    cloud: isHosted,
    uploading: isHosted && requested && !preview && !error,
    waiting: isHosted && !requested && !error,
    request: () => {
      if (!original || !session || requested) return;
      setRequested(true);
      void session.request(original);
    },
    apply: () => {
      if (!canApply) return;
      setApplying(true);
      session?.apply();
    },
    applying,
    canApply,
    edits,
    error,
    options,
    original,
    paint,
    preview,
    update,
  };
};
