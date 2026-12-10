import { createRecordType } from "@punchpress/store";
import { z } from "zod";
import { createValidator, metaSchema } from "./shared";

// tldraw `records/TLDocument.ts`: one singleton per file.
export const DOCUMENT_RECORD_ID = "document:document";

export const documentRecordSchema = z
  .object({
    id: z.literal(DOCUMENT_RECORD_ID),
    meta: metaSchema,
    name: z.string(),
    typeName: z.literal("document"),
  })
  .strict();

export type DocumentRecord = z.infer<typeof documentRecordSchema>;

export const DocumentRecordType = createRecordType<DocumentRecord>("document", {
  createDefaultProperties: () => ({ meta: {}, name: "" }),
  validator: createValidator(documentRecordSchema),
});
