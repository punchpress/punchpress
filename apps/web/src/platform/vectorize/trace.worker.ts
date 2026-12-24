import {
  prepareTraceColors,
  vectorize,
  type Vectorization,
} from "@punchpress/vectorizer";
import { needsFlatPalette } from "./finish";
import { isHosted } from "./hosted";
import { prepareHostedColors } from "./paint";
import type { TraceRequest, TraceReply } from "./protocol";
import type { TraceSource } from "./trace-source";

const send = (reply: TraceReply) =>
  globalThis.postMessage(reply, { transfer: [] });

const context = ({ width, height }: { width: number; height: number }) => {
  const ctx = new OffscreenCanvas(width, height).getContext("2d");
  if (!ctx) throw new Error("Could not read image pixels.");
  ctx.imageSmoothingQuality = "high";
  return ctx;
};

const pixels = async ({ bitmap, frame, width, height }: TraceSource) => {
  const ctx = context({ width, height });
  ctx.drawImage(bitmap, frame.x, frame.y, frame.width, frame.height);
  bitmap.close();
  send({ type: "original", image: await ctx.canvas.convertToBlob() });
  if (isHosted) return null;
  return { width, height, data: ctx.getImageData(0, 0, width, height).data };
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
