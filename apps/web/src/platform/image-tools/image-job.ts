import type {
  DesktopImageToolReply,
  DesktopImageToolRequest,
} from "@punchpress/desktop-ipc";
import type { Editor } from "@punchpress/engine";
import type { NodeDocument } from "@punchpress/punch-schema";
import { readImageSource } from "./image-source";

const CANCELED = "Canceled.";

const pictureFields = [
  "assetId",
  "baseHeight",
  "baseWidth",
  "baseX",
  "baseY",
  "height",
  "src",
  "width",
] as const;

export const hasSamePicture = (
  before?: NodeDocument | null,
  after?: NodeDocument | null
) =>
  before?.type === "image" &&
  after?.type === "image" &&
  pictureFields.every((field) => before[field] === after[field]);

export const openImageJob = (
  editor: Editor,
  nodeId: string,
  onFail: (message: string) => void,
  id: string = crypto.randomUUID()
) => {
  const node = editor.nodes.get(nodeId);
  let closed = false;
  let sending = false;
  let unsubscribe: (() => void) | undefined;

  const close = () => {
    if (closed) return;
    closed = true;
    if (sending) void window.electron?.imageTools.cancel(id);
    unsubscribe?.();
  };
  const fail = (message: string) => {
    if (closed) return;
    close();
    onFail(message);
  };
  const changed = () =>
    fail("The image changed. Start again to use the latest pixels.");
  const assertOpen = () => {
    if (closed) throw new Error(CANCELED);
  };

  return {
    close,
    editor,
    fail,
    isClosed: () => closed,
    isCurrent: () => {
      if (closed) return false;
      if (hasSamePicture(node, editor.nodes.get(nodeId))) return true;
      changed();
      return false;
    },
    nodeId,
    read: async () => {
      assertOpen();
      if (node?.type !== "image") throw new Error("Select an image.");
      unsubscribe ??= editor.rasterSurface?.subscribePresentation?.(
        nodeId,
        changed
      );
      return await readImageSource(editor, node);
    },
    send: async (
      request: DesktopImageToolRequest
    ): Promise<Exclude<DesktopImageToolReply, { error: string }>> => {
      assertOpen();
      const bridge = window.electron?.imageTools;
      if (!bridge) throw new Error("Open PunchPress desktop to use this tool.");
      sending = true;
      try {
        const reply = await bridge.run({ ...request, id });
        assertOpen();
        if ("error" in reply) throw new Error(reply.error);
        return reply;
      } finally {
        sending = false;
      }
    },
  };
};

export type ImageJob = ReturnType<typeof openImageJob>;

export const runImageJob = <Result>(
  editor: Editor,
  nodeId: string,
  signal: AbortSignal,
  work: (job: ImageJob) => Promise<Result>
) =>
  new Promise<Result>((resolve, reject) => {
    const job = openImageJob(editor, nodeId, (message) =>
      reject(new Error(message))
    );
    const cancel = () => job.fail(CANCELED);
    signal.addEventListener("abort", cancel, { once: true });
    if (signal.aborted) cancel();
    work(job)
      .then((result) => {
        if (job.isCurrent()) resolve(result);
      })
      .catch(reject)
      .finally(() => {
        signal.removeEventListener("abort", cancel);
        job.close();
      });
  });
