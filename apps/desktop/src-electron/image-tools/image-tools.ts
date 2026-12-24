import {
  type DesktopImageToolReply,
  type DesktopImageToolRequest,
  DESKTOP_INVOKE_CHANNELS as channels,
} from "@punchpress/desktop-ipc";
import { net, type WebContents } from "electron";
import { handleDesktopInvoke } from "../typed-ipc.js";
import { hasApiKey, readApiKey, saveApiKey } from "./api-key.js";
import {
  buildToolRequest,
  statusMessage,
  TOOL_TIMEOUT_MS,
} from "./image-tool-request.js";
import { openInspectorWindow } from "./inspector-window.js";

const readReply = async (
  { tool }: DesktopImageToolRequest,
  response: Response,
  owner: WebContents
): Promise<DesktopImageToolReply> => {
  if (tool === "remove-background")
    return { png: new Uint8Array(await response.arrayBuffer()) };
  if (tool !== "inspect") return { json: await response.text() };
  await openInspectorWindow(response.body, owner);
  return { opened: true };
};

export const runImageTool = async (
  request: DesktopImageToolRequest,
  canceled: AbortSignal,
  owner: WebContents
): Promise<DesktopImageToolReply> => {
  const upload = buildToolRequest(request);
  if ("error" in upload) return upload;
  const key = readApiKey();
  if (!key) return { error: "Save your key in Settings → Image tools." };
  const timeout = AbortSignal.timeout(TOOL_TIMEOUT_MS[request.tool]);
  try {
    const response = await net.fetch(upload.url, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      headers: { Accept: upload.accept, Authorization: `Bearer ${key}` },
      body: upload.body,
      signal: AbortSignal.any([canceled, timeout]),
    });
    if (!response.ok)
      return { error: statusMessage(request.tool, response.status) };
    return await readReply(request, response, owner);
  } catch {
    if (canceled.aborted) return { error: "Canceled." };
    return {
      error: timeout.aborted
        ? "The service took too long to answer. Please retry."
        : "Couldn’t reach api.punchpress.app. Check your connection.",
    };
  }
};

export const registerImageTools = () => {
  const jobs = new Map<string, AbortController>();
  handleDesktopInvoke(channels.imageToolsConfigured, hasApiKey);
  handleDesktopInvoke(channels.imageToolsSave, (_event, key) =>
    saveApiKey(key)
  );
  handleDesktopInvoke(channels.imageToolsCancel, ({ sender }, id) => {
    jobs.get(`${sender.id}:${id}`)?.abort();
  });
  handleDesktopInvoke(
    channels.imageToolsRun,
    async ({ sender }, { id, ...request }) => {
      const job = `${sender.id}:${id}`;
      const controller = new AbortController();
      jobs.set(job, controller);
      try {
        return await runImageTool(request, controller.signal, sender);
      } finally {
        jobs.delete(job);
      }
    }
  );
};
