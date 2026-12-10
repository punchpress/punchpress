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
import { createValidator, indexKeySchema, metaSchema } from "./shared";

// tldraw `records/TLShape.ts`: one `node` record type, discriminated by
// `type`. `index` orders siblings that share a `parentId`. Image nodes point
// at an `asset` record; pixels never live on the node.
const recordFields = {
  index: indexKeySchema,
  meta: metaSchema,
  typeName: z.literal("node"),
};

export const nodeRecordSchema = z.discriminatedUnion("type", [
  textNodeSchema.extend(recordFields),
  groupNodeSchema.extend(recordFields),
  emptyNodeSchema.extend(recordFields),
  artboardNodeSchema.extend(recordFields),
  shapeNodeSchema.extend(recordFields),
  imageNodeSchema
    .omit({ mimeType: true, src: true })
    .extend({ ...recordFields, assetId: z.string().startsWith("asset:") }),
  vectorNodeSchema.extend(recordFields),
  pathNodeSchema.extend(recordFields),
]);

export type NodeRecord = z.infer<typeof nodeRecordSchema>;

export const NodeRecordType = createRecordType<NodeRecord>("node", {
  validator: createValidator(nodeRecordSchema),
});
