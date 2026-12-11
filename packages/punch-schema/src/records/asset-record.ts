import { createRecordType } from "@punchpress/store";
import { z } from "zod";
import { imageMimeTypeSchema } from "../schema";
import { createValidator, metaSchema } from "./shared";

// tldraw `records/TLAsset.ts` + `assets/TLImageAsset.ts`. `src` is whatever
// the asset store's `upload` returned: a data URL for the built-in store, a
// relative `assets/` path in a folder workspace, or a host URL.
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
