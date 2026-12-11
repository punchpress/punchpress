import { z } from "zod";
import { addVectorChildEffectIssues } from "./effects-schema";
import { normalizeNodesForSchema } from "./normalize";
import { addParentCycleIssues, nodeSchema } from "./schema";
import { canonicalizeTreeOrder } from "./tree-order";

export const PUNCH_CLIPBOARD_MIME_TYPE =
  "application/vnd.punchpress-clipboard+json";
export const PUNCH_CLIPBOARD_HTML_ATTRIBUTE = "data-punchpress-clipboard";

export const clipboardContentSchema = z
  .object({
    nodes: z.array(nodeSchema),
    /** Set when the one image node holds pixels copied from this plane. */
    pixelPlaneId: z.string().min(1).optional(),
    rootNodeIds: z.array(z.string().min(1)),
    type: z.literal(PUNCH_CLIPBOARD_MIME_TYPE),
    version: z.literal(1),
  })
  .strict()
  .superRefine((content, context) => {
    addParentCycleIssues(content.nodes, context);
    addVectorChildEffectIssues(content.nodes, context);
  });

export const parseClipboardContent = (value: string) => {
  const content = JSON.parse(value);

  return clipboardContentSchema.parse({
    ...content,
    nodes: Array.isArray(content?.nodes)
      ? canonicalizeTreeOrder(
          normalizeNodesForSchema(content.nodes) as unknown as { id: string }[]
        )
      : content?.nodes,
  });
};

export const serializeClipboardContent = (content: unknown) => {
  const parsed = content as Record<string, unknown>;

  return JSON.stringify(
    clipboardContentSchema.parse({
      ...parsed,
      nodes: Array.isArray(parsed?.nodes)
        ? normalizeNodesForSchema(parsed.nodes)
        : parsed?.nodes,
    })
  );
};

export type ClipboardContent = z.infer<typeof clipboardContentSchema>;
