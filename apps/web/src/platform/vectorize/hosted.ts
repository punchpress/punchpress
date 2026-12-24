import type { Vectorization, VectorizeOptions } from "@punchpress/vectorizer";
import { needsFlatPalette } from "./finish";

export const isHosted = import.meta.env.VITE_VECTORIZER_ENABLED !== "true";

export const requestArtwork = async (
  id: string,
  image: Blob,
  options: VectorizeOptions,
  signal: AbortSignal
) => {
  const bridge = window.electron?.vectorizer;
  if (!bridge) throw new Error("Open PunchPress desktop to trace this image.");
  const png = new Uint8Array(await image.arrayBuffer());
  const send = async (settings: VectorizeOptions) => {
    signal.throwIfAborted();
    const response = await bridge.trace({ id, png, options: settings });
    if ("error" in response) throw new Error(response.error);
    const art: Vectorization = JSON.parse(response.json);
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
