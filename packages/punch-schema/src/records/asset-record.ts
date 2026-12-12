import { createRecordType } from "@punchpress/store";
import { z } from "zod";
import { imageMimeTypeSchema } from "../schema";
import { createValidator, metaSchema } from "./shared";

export const assetRecordSchema = z
  .object({
    id: z.string().startsWith("asset:"),
    meta: metaSchema,
    props: z
      .object({
        fileSize: z.number().nonnegative().optional(),
        h: z.number().positive(),
        mimeType: imageMimeTypeSchema,
        name: z.string(),
        src: z.string().nullable(),
        w: z.number().positive(),
      })
      .strict(),
    type: z.literal("image"),
    typeName: z.literal("asset"),
  })
  .strict();

export type AssetRecord = z.infer<typeof assetRecordSchema>;

export const AssetRecordType = createRecordType<AssetRecord>("asset", {
  createDefaultProperties: () => ({ meta: {} }),
  validator: createValidator(assetRecordSchema),
});
