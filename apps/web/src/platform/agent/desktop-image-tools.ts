import type { AgentImageTools } from "@punchpress/agent";
import { isToolAvailable } from "../image-tools/availability";
import { requestCutout, toCutoutImage } from "../image-tools/cutout";
import { runImageJob } from "../image-tools/image-job";
import { drawSource } from "../image-tools/image-source";
import { prepareUpload } from "../image-tools/upload";
import { traceOptions } from "../vectorize/finish";
import { requestArtwork } from "../vectorize/hosted";

const removeBackground: AgentImageTools["removeBackground"] = (
  editor,
  nodeId,
  signal
) =>
  runImageJob(editor, nodeId, signal, async (job) =>
    toCutoutImage(await requestCutout(job, await prepareUpload(job)))
  );

const vectorize: AgentImageTools["vectorize"] = (
  editor,
  nodeId,
  options,
  signal
) =>
  runImageJob(editor, nodeId, signal, async (job) => {
    const source = await job.read();
    const image = await drawSource(source).canvas.convertToBlob();
    source.bitmap.close();
    const { result } = await requestArtwork(job, image, traceOptions(options));
    return result;
  });

export const desktopImageTools = (): AgentImageTools => ({
  ...(isToolAvailable("remove-background") ? { removeBackground } : {}),
  ...(isToolAvailable("vectorize") ? { vectorize } : {}),
});
