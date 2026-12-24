import type { Vectorization, VectorizeOptions } from "@punchpress/vectorizer";
import type { ImageJob } from "../image-tools/image-job";
import { toBytes } from "../image-tools/upload";
import { needsFlatPalette } from "./finish";

export const isHosted = import.meta.env.VITE_VECTORIZER_ENABLED !== "true";

export const requestArtwork = async (
  job: ImageJob,
  image: Blob,
  options: VectorizeOptions
) => {
  const png = await toBytes(image);
  const send = async (settings: VectorizeOptions) => {
    const reply = await job.send({ options: settings, png, tool: "vectorize" });
    if (!("json" in reply)) throw new Error("Invalid vector artwork.");
    const art: Vectorization = JSON.parse(reply.json);
    if (!(typeof art.svg === "string" && Array.isArray(art.layers)))
      throw new Error("Invalid vector artwork.");
    return art;
  };
  const art = await send(options);
  const flattened = needsFlatPalette(art);
  const result = flattened
    ? await send({ ...options, mode: "flat", colors: 16 })
    : art;
  return { result, flattened };
};
