import { createRecordType } from "@punchpress/store";
import { z } from "zod";
import { createValidator, metaSchema } from "./shared";

// tldraw `records/TLComment.ts`. Bodies are plain text in v1; reactions are
// not modeled yet. `number` and `work` are Punch Press additions: a stable
// pin number people and agents cite, and the agent's claim on the thread,
// kept apart from `resolved` (the person's acceptance).
const finite = z.number().refine(Number.isFinite);

export const commentWorkSchema = z
  .object({
    at: finite,
    by: z.string(),
    status: z.enum(["fixing", "fixed"]),
  })
  .strict();

export const commentAnchorSchema = z.discriminatedUnion("type", [
  z
    .object({
      isPrecise: z.boolean(),
      shapeId: z.string().min(1),
      type: z.literal("shape"),
      x: finite,
      y: finite,
    })
    .strict(),
  z.object({ type: z.literal("point"), x: finite, y: finite }).strict(),
  z
    .object({
      h: finite,
      pinX: finite.optional(),
      pinY: finite.optional(),
      type: z.literal("region"),
      w: finite,
      x: finite,
      y: finite,
    })
    .strict(),
  z.object({ type: z.literal("page") }).strict(),
]);

export const commentThreadRecordSchema = z
  .object({
    anchor: commentAnchorSchema,
    createdAt: finite,
    createdBy: z.string(),
    id: z.string().startsWith("comment-thread:"),
    isDeleted: z.boolean(),
    meta: metaSchema,
    number: z.number().int().positive(),
    pageId: z.string().startsWith("page:"),
    resolved: z.object({ at: finite, by: z.string() }).strict().nullable(),
    typeName: z.literal("comment-thread"),
    work: commentWorkSchema.nullable(),
  })
  .strict();

export const commentRecordSchema = z
  .object({
    authorId: z.string(),
    body: z.string(),
    createdAt: finite,
    editedAt: finite.nullable(),
    id: z.string().startsWith("comment:"),
    isDeleted: z.boolean(),
    meta: metaSchema,
    pageId: z.string().startsWith("page:"),
    threadId: z.string().startsWith("comment-thread:"),
    typeName: z.literal("comment"),
  })
  .strict();

export type CommentAnchor = z.infer<typeof commentAnchorSchema>;
export type CommentThreadRecord = z.infer<typeof commentThreadRecordSchema>;
export type CommentWork = z.infer<typeof commentWorkSchema>;
export type CommentRecord = z.infer<typeof commentRecordSchema>;

export const COMMENTS_LANE = "comments";

export const CommentThreadRecordType = createRecordType<CommentThreadRecord>(
  "comment-thread",
  {
    lane: COMMENTS_LANE,
    createDefaultProperties: () => ({
      isDeleted: false,
      meta: {},
      resolved: null,
      work: null,
    }),
    validator: createValidator(commentThreadRecordSchema),
  }
);

export const CommentRecordType = createRecordType<CommentRecord>("comment", {
  lane: COMMENTS_LANE,
  createDefaultProperties: () => ({
    editedAt: null,
    isDeleted: false,
    meta: {},
  }),
  validator: createValidator(commentRecordSchema),
});
