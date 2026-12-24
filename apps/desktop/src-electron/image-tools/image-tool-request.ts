import {
  type DesktopImageTool,
  type DesktopImageToolRequest,
  IMAGE_UPLOAD_LIMIT_BYTES,
} from "@punchpress/desktop-ipc";
import { vectorizerUrl } from "./vectorizer-url.js";

const API = "https://api.punchpress.app/v1/";

// WARNING: agentImageTools in packages/agent gives each call longer than these limits. Raise both together, or a tool commits after the agent was told it failed (2026-12).
export const TOOL_TIMEOUT_MS: Record<DesktopImageTool, number> = {
  vectorize: 120_000,
  "remove-background": 180_000,
  analyze: 120_000,
  inspect: 120_000,
};

const UNREADABLE: Record<DesktopImageTool, string> = {
  vectorize: "Try fewer colors or a smaller image.",
  "remove-background": "No clear subject was found to keep in this image.",
  analyze: "This image couldn’t be analyzed. Try a smaller one.",
  inspect: "This image couldn’t be inspected. Try a smaller one.",
};

const STATUSES = new Map([
  [401, "Check your API key in Settings → Image tools."],
  [404, "This tool isn’t available yet."],
  [413, "Use a smaller image. The upload limit is 20 MB."],
  [429, "Another image is still being processed. Retry in a moment."],
  [502, "The service is starting. Retry in a moment."],
  [503, "The service is starting. Retry in a moment."],
]);

export const statusMessage = (tool: DesktopImageTool, status: number) =>
  status === 422
    ? UNREADABLE[tool]
    : (STATUSES.get(status) ?? "Something went wrong. Please retry.");

const png = (bytes: Uint8Array) =>
  new Blob([Buffer.from(bytes)], { type: "image/png" });

const form = (parts: Record<string, [fileName: string, bytes: Uint8Array]>) => {
  const body = new FormData();
  for (const [field, [fileName, bytes]] of Object.entries(parts))
    body.append(field, png(bytes), fileName);
  return body;
};

export const buildToolRequest = (
  request: DesktopImageToolRequest
):
  | { error: string }
  | { url: string; accept: string; body: Blob | FormData } => {
  const uploads =
    "original" in request && request.original !== undefined
      ? [request.png, request.original]
      : [request.png];
  const size = uploads.reduce(
    (total, image) =>
      image instanceof Uint8Array ? total + image.length : Number.NaN,
    0
  );
  if (!(size > 0 && size <= IMAGE_UPLOAD_LIMIT_BYTES))
    return { error: "Use an image under 20 MB." };
  switch (request.tool) {
    case "vectorize": {
      const url = vectorizerUrl(request.options);
      return url
        ? { url: url.href, accept: "application/json", body: png(request.png) }
        : {
            error:
              "Use whole-pixel spacing from 2 to 64 px and an angle from 0° to 90°.",
          };
    }
    case "remove-background":
      return {
        url: `${API}remove-background`,
        accept: "image/png",
        body: png(request.png),
      };
    case "analyze":
      return {
        url: `${API}analyze-image`,
        accept: "application/json",
        body: request.original
          ? form({
              reference: ["Original.png", request.original],
              candidate: ["Cutout.png", request.png],
            })
          : png(request.png),
      };
    case "inspect":
      return {
        url: `${API}inspect-image`,
        accept: "text/html",
        body: request.original
          ? form({
              image: ["Original.png", request.original],
              compare: ["Cutout.png", request.png],
            })
          : form({ image: ["Image.png", request.png] }),
      };
    default:
      return { error: "This tool isn’t available yet." };
  }
};
