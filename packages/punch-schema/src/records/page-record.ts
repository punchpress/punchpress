import { createRecordType } from "@punchpress/store";
import { z } from "zod";
import { createValidator, indexKeySchema, metaSchema } from "./shared";

// tldraw `records/TLPage.ts`. v1 documents hold one page.
export const DEFAULT_PAGE_ID = "page:page";

export const pageRecordSchema = z
  .object({
    id: z.string().startsWith("page:"),
    index: indexKeySchema,
    meta: metaSchema,
    name: z.string(),
    typeName: z.literal("page"),
  })
  .strict();

export type PageRecord = z.infer<typeof pageRecordSchema>;

export const PageRecordType = createRecordType<PageRecord>("page", {
  createDefaultProperties: () => ({ index: "a1", meta: {}, name: "Page 1" }),
  validator: createValidator(pageRecordSchema),
});
