import { useEffect, useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { type ImageJob, openImageJob } from "./image-job";

const SLOW_AFTER_MS = 10_000;

export const useImageJob = <Input>(
  nodeId: string,
  prepare: (job: ImageJob) => Promise<Input>
) => {
  const editor = useEditor();
  const [jobId, setJobId] = useState(() => crypto.randomUUID());
  const [job, setJob] = useState<ImageJob>();
  const [input, setInput] = useState<Input>();
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const next = openImageJob(
      editor,
      nodeId,
      (message) => {
        setError(message);
        setRunning(false);
      },
      jobId
    );
    setJob(next);
    prepare(next)
      .then((prepared) => {
        if (!next.isClosed()) setInput(prepared);
      })
      .catch(() => next.fail("Could not read this image. Try a PNG or JPEG."));
    return next.close;
  }, [editor, jobId, nodeId, prepare]);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [running]);

  return {
    error,
    input,
    ready: Boolean(input) && !running && !error,
    retry: () => {
      setError("");
      setInput(undefined);
      setJobId(crypto.randomUUID());
    },
    run: async (work: (job: ImageJob, input: Input) => Promise<void>) => {
      if (!job || !input || running || job.isClosed()) return;
      setRunning(true);
      try {
        await work(job, input);
      } catch (failure) {
        job.fail(
          failure instanceof Error ? failure.message : "Something went wrong."
        );
      } finally {
        if (!job.isClosed()) setRunning(false);
      }
    },
    running,
    slow,
  };
};
