import type { Vectorization, VectorizeOptions } from "@punchpress/vectorizer";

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
  if (
    art.layers.some(
      ({ gradient }) =>
        gradient && (gradient.kind === "radial" || gradient.stops.length > 8)
    )
  ) {
    return send({ ...options, mode: "flat", colors: 16 });
  }
  return art;
};
