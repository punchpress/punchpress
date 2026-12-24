import { useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import { type Cutout, requestCutout, toCutoutImage } from "./cutout";
import { prepareUpload } from "./upload";
import { useImageJob } from "./use-image-job";

export const useCutout = (nodeId: string, onApplied: () => void) => {
  const editor = useEditor();
  const [cutout, setCutout] = useState<Cutout>();
  const { input, ready, retry, run, ...state } = useImageJob(
    nodeId,
    prepareUpload
  );
  return {
    ...state,
    apply: () =>
      run(async (job) => {
        if (!cutout) return;
        const image = await toCutoutImage(cutout);
        if (!job.isCurrent()) return;
        if (!editor.document.images.applyCutout(nodeId, image))
          throw new Error("This layer can no longer be changed.");
        onApplied();
      }),
    canApply: ready && Boolean(cutout),
    canRequest: ready && !cutout,
    cutout,
    original: input?.image,
    request: () =>
      run(async (job, upload) => setCutout(await requestCutout(job, upload))),
    retry: () => {
      setCutout(undefined);
      retry();
    },
  };
};
