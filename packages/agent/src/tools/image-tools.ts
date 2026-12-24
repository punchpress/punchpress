import type {
  CutoutImage,
  Editor,
  ImageReplacement,
  TraceArtwork,
} from "@punchpress/engine";
import type { AssetRecord, NodeRecord } from "@punchpress/punch-schema";
import { z } from "zod";
import { commitAgentEdit } from "../edit/commit-agent-edit";
import { createImageAsset } from "../edit/load-image";
import { finishNodes, markWorking } from "../presence/agent-presence";
import { error, json, type ToolCall } from "./tool-helpers";

const vectorizeInput = z.object({
  node: z.string().describe("Image node id."),
  mode: z
    .enum(["auto", "flat", "ink"])
    .optional()
    .describe("auto (default), flat = limited palette, ink = one color."),
  colors: z
    .number()
    .int()
    .min(2)
    .max(32)
    .optional()
    .describe("With flat; 16 by default."),
  detail: z.enum(["smooth", "balanced", "fine"]).optional(),
  background: z.enum(["keep", "remove", "knockout"]).optional(),
  finish: z
    .enum(["print", "preserve", "solid", "illustrated", "halftone"])
    .optional()
    .describe("With auto. How shading is drawn; print by default."),
});

export type AgentVectorizeOptions = Omit<
  z.infer<typeof vectorizeInput>,
  "node"
>;

export interface AgentImageTools {
  removeBackground?(
    editor: Editor,
    nodeId: string,
    signal: AbortSignal
  ): Promise<CutoutImage>;
  vectorize?(
    editor: Editor,
    nodeId: string,
    options: AgentVectorizeOptions,
    signal: AbortSignal
  ): Promise<TraceArtwork>;
}

const shared =
  "Sends the visible pixels to the person's image service with the key saved in Punch Press, so run it only when the task calls for it. The result takes the image's exact place and the original stays below it as a hidden layer. The image must be visible, unlocked, and free of masks and clipping.";

const PLACE = "Could not place the result: the image changed or was removed.";

// WARNING: Keep each timeoutMs above what the tool can take: TOOL_TIMEOUT_MS in the desktop image-tool-request.ts, twice for a retraced gradient, plus time to encode and commit (2026-12).
export const agentImageTools = {
  remove_background: {
    description: `Cut the background out of a placed image. ${shared} Can take up to 3 minutes after a quiet spell. Returns the new image node.`,
    input: z.object({ node: z.string().describe("Image node id.") }),
    requires: "removeBackground",
    timeoutMs: 240_000,
    run: async (call: ToolCall, { node }: { node: string }) =>
      withImage(call, node, async () => {
        const { editor } = call.session;
        const cutout = await call.host.imageTools?.removeBackground?.(
          editor,
          node,
          call.signal
        );
        if (!cutout) return error("This host cannot remove backgrounds.");
        const asset = await editor.assets.uploadPixels(
          createImageAsset(
            {
              dataUrl: cutout.src,
              height: cutout.height,
              mimeType: "image/png",
              width: cutout.width,
            },
            "Cutout"
          )
        );
        const id = await place(
          call,
          node,
          () => editor.document.images.planCutout(node, cutout),
          asset
        );
        return { id, original: node };
      }),
  },
  vectorize_image: {
    description: `Trace a placed image into a group of editable paths, one or more per ink. ${shared} Can take a few minutes. Returns the new group; read_nodes lists its paths.`,
    input: vectorizeInput,
    requires: "vectorize",
    timeoutMs: 300_000,
    run: async (
      call: ToolCall,
      { node, ...options }: z.infer<typeof vectorizeInput>
    ) =>
      withImage(call, node, async () => {
        const { editor } = call.session;
        const art = await call.host.imageTools?.vectorize?.(
          editor,
          node,
          options,
          call.signal
        );
        if (!art) return error("This host cannot vectorize images.");
        const id = await place(call, node, () =>
          editor.document.images.planVectorization(node, art)
        );
        return {
          id,
          inks: [...new Set(art.layers.map((layer) => layer.color))],
          original: node,
        };
      }),
  },
} as const;

const withImage = async (
  { session }: ToolCall,
  nodeId: string,
  work: () => Promise<object>
) => {
  if (session.editor.nodes.get(nodeId)?.type !== "image")
    return error(`${nodeId} is not an image node.`);
  if (!session.editor.document.images.canReplace(nodeId))
    return error(
      "This image is hidden, locked, masked, clipped, or being edited."
    );
  markWorking(session, [nodeId]);
  try {
    return json(await work());
  } finally {
    finishNodes(session, [nodeId]);
  }
};

const place = async (
  { host, session, signal }: ToolCall,
  imageId: string,
  makePlan: () => ImageReplacement | null,
  asset?: AssetRecord
) => {
  let rootId = "";
  const result = await commitAgentEdit(
    {
      isOpen: () => !signal.aborted && (host.isOpen?.(session.editor) ?? true),
      session,
    },
    {
      touches: (nodeId) => nodeId === imageId,
      write: (copy, validate) => {
        const plan = copy.hasNode(imageId) ? makePlan() : null;
        if (!plan) return { error: PLACE, ok: false, opIndex: -1 };
        ({ rootId } = plan);
        const siblings = copy.children(plan.parentId);
        const slot = siblings.findIndex(({ id }) => id === imageId) + 1;
        const index = copy.indexAt(plan.parentId, slot);
        const children = plan.nodes.filter(({ id }) => id !== rootId);
        const indices = copy.indicesAt(
          rootId,
          undefined,
          children.length,
          new Set()
        );
        copy.put({ ...copy.node(imageId), visible: false });
        if (asset) copy.put(asset);
        for (const node of plan.nodes) {
          const {
            mimeType: _mimeType,
            src: _src,
            ...fields
          } = { mimeType: undefined, src: undefined, ...node };
          copy.put({
            ...fields,
            ...(asset ? { assetId: asset.id } : {}),
            index: node.id === rootId ? index : indices[children.indexOf(node)],
            meta: {},
            typeName: "node",
          } as NodeRecord);
        }
        validate();
        return { touched: new Set([rootId]) };
      },
    }
  );
  return result.ok ? rootId : error(result.error);
};
