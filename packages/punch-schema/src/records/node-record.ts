import { createRecordType } from "@punchpress/store";
import { z } from "zod";
import {
  artboardNodeSchema,
  emptyNodeSchema,
  groupNodeSchema,
  imageNodeSchema,
  pathNodeSchema,
  shapeNodeSchema,
  textNodeSchema,
  vectorNodeSchema,
} from "../schema";
import { maskRecordFields } from "../mask-schema";
import { createValidator, indexKeySchema, metaSchema } from "./shared";

// tldraw `records/TLShape.ts`: one `node` record type, discriminated by
// `type`. `index` orders siblings that share a `parentId`. Image nodes point
// at an `asset` record, and so does a layer mask; pixels never live on the
// node.
const recordFields = {
  index: indexKeySchema,
  meta: metaSchema,
  typeName: z.literal("node"),
};

export const nodeRecordSchema = z.discriminatedUnion("type", [
  textNodeSchema.extend({ ...recordFields, ...maskRecordFields }),
  groupNodeSchema.extend({ ...recordFields, ...maskRecordFields }),
  emptyNodeSchema.extend(recordFields),
  artboardNodeSchema.extend(recordFields),
  shapeNodeSchema.extend({ ...recordFields, ...maskRecordFields }),
  imageNodeSchema
    .omit({ mimeType: true, src: true })
    .extend({
      ...recordFields,
      ...maskRecordFields,
      assetId: z.string().startsWith("asset:"),
    }),
  vectorNodeSchema.extend({ ...recordFields, ...maskRecordFields }),
  pathNodeSchema.extend({ ...recordFields, ...maskRecordFields }),
]);

export type NodeRecord = z.infer<typeof nodeRecordSchema>;

// Local engine writes check identity, kind, parent and order; full per-kind
// fields are checked where documents cross a boundary (files, snapshots,
// remote merges), as the engine validated before the record store.
const nodeEnvelopeSchema = z
  .object({
    ...recordFields,
    id: z.string().min(1),
    parentId: z.string().min(1),
    type: z.enum([
      "artboard",
      "empty",
      "group",
      "image",
      "path",
      "shape",
      "text",
      "vector",
    ]),
  })
  .loose();

export const NodeRecordType = createRecordType<NodeRecord>("node", {
  envelopeValidator: createValidator(nodeEnvelopeSchema) as {
    validate: (value: unknown) => NodeRecord;
  },
  validator: createValidator(nodeRecordSchema),
});
