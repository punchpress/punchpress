import { createRecordType } from "@punchpress/store";
import { z } from "zod";
import { maskRecordFields } from "../mask-schema";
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
  imageNodeSchema.omit({ mimeType: true, src: true }).extend({
    ...recordFields,
    ...maskRecordFields,
    assetId: z.string().startsWith("asset:"),
  }),
  vectorNodeSchema.extend({ ...recordFields, ...maskRecordFields }),
  pathNodeSchema.extend({ ...recordFields, ...maskRecordFields }),
]);

export type NodeRecord = z.infer<typeof nodeRecordSchema>;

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
