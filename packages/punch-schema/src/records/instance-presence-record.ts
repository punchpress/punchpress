import { createRecordType } from "@punchpress/store";
import { z } from "zod";
import { createValidator, metaSchema } from "./shared";

export const instancePresenceRecordSchema = z
  .object({
    color: z.string(),
    cursor: z.object({ x: z.number(), y: z.number() }).strict().nullable(),
    id: z.string().startsWith("instance-presence:"),
    kind: z.enum(["person", "agent"]),
    lastActivityTimestamp: z.number().nullable(),
    meta: metaSchema,
    selectedNodeIds: z.array(z.string()),
    typeName: z.literal("instance-presence"),
    userId: z.string(),
    userName: z.string(),
    workingNodeIds: z.array(z.string()),
  })
  .strict();

export type InstancePresenceRecord = z.infer<
  typeof instancePresenceRecordSchema
>;

export const InstancePresenceRecordType =
  createRecordType<InstancePresenceRecord>("instance-presence", {
    createDefaultProperties: () => ({
      cursor: null,
      lastActivityTimestamp: null,
      meta: {},
      selectedNodeIds: [],
      workingNodeIds: [],
    }),
    scope: "presence",
    validator: createValidator(instancePresenceRecordSchema),
  });
