import { useState } from "react";
import { describeAnalysis, type Findings } from "./findings";
import type { ImageJob } from "./image-job";
import { type PreparedComparison, prepareComparison, toBytes } from "./upload";
import { useImageJob } from "./use-image-job";

const send = async (
  tool: "analyze" | "inspect",
  job: ImageJob,
  { image, original }: PreparedComparison
) =>
  await job.send({
    png: await toBytes(image),
    tool,
    ...(original ? { original: await toBytes(original) } : {}),
  });

export const useAnalysis = (nodeId: string) => {
  const [findings, setFindings] = useState<Findings>();
  const [active, setActive] = useState<"analyze" | "inspect">();
  const { input, run, ...state } = useImageJob(nodeId, prepareComparison);
  return {
    ...state,
    active: state.running ? active : undefined,
    analyze: () => {
      setActive("analyze");
      return run(async (job, prepared) => {
        const reply = await send("analyze", job, prepared);
        if (!("json" in reply)) throw new Error("The service sent no result.");
        setFindings(describeAnalysis(JSON.parse(reply.json)));
      });
    },
    compares: Boolean(input?.original),
    findings,
    inspect: () => {
      setActive("inspect");
      return run(async (job, prepared) => {
        await send("inspect", job, prepared);
      });
    },
    size: input?.size,
  };
};
