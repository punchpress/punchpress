import {
  prepareTraceColors,
  vectorize,
  type Vectorization,
} from "@punchpress/vectorizer";
import { drawSource, type ImageSource } from "../image-tools/image-source";
import { needsFlatPalette } from "./finish";
import { isHosted } from "./hosted";
import { prepareHostedColors } from "./paint";
import type { TraceRequest, TraceReply } from "./protocol";

const send = (reply: TraceReply) =>
  globalThis.postMessage(reply, { transfer: [] });

const pixels = async (source: ImageSource) => {
  const { width, height } = source;
  const context = drawSource(source);
  source.bitmap.close();
  send({ type: "original", image: await context.canvas.convertToBlob() });
  if (isHosted) return null;
  return {
    width,
    height,
    data: context.getImageData(0, 0, width, height).data,
  };
};

let colors: ReturnType<typeof prepareTraceColors>;
let result: Vectorization;
let flattened = false;

globalThis.onmessage = async ({ data }: MessageEvent<TraceRequest>) => {
  try {
    if (data.type === "apply") {
      send({ type: "result", result });
      return;
    }
    if (data.type === "trace") {
      const rgba = await pixels(data.source);
      if (!rgba) return;
      result = vectorize(rgba, data.options);
      flattened = needsFlatPalette(result);
      if (flattened) {
        result = vectorize(rgba, { ...data.options, mode: "flat", colors: 16 });
      }
      colors = prepareTraceColors(result);
    } else if (data.type === "hosted") {
      flattened = data.flattened;
      result = data.result;
      colors = prepareHostedColors(result);
    } else {
      result = colors.paint(data.edits);
    }
    const { anchors, contours, svg } = result;
    const { width, height } = result.sampledAt ?? result;
    send({
      type: "preview",
      preview: {
        flattened,
        anchors,
        contours,
        width,
        height,
        inks: colors.inks,
        svg: new Blob([svg], { type: "image/svg+xml" }),
      },
    });
  } catch (error) {
    send({
      type: "error",
      message:
        error instanceof Error
          ? error.message
          : "Could not vectorize the image.",
    });
  }
};
