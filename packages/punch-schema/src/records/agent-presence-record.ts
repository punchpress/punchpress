import { createRecordType } from "@punchpress/store";
import { z } from "zod";
import { createValidator, metaSchema } from "./shared";

// tldraw `records/TLPresence.ts` (`instance_presence`): who is working on
// which nodes right now. Presence scope never saves and never enters undo.
export const agentPresenceRecordSchema = z
  .object({
    id: z.string().startsWith("agent-presence:"),
    lastActiveAt: z.number(),
    meta: metaSchema,
    name: z.string(),
    nodeIds: z.array(z.string()),
    typeName: z.literal("agent-presence"),
  })
  .strict();

export type AgentPresenceRecord = z.infer<typeof agentPresenceRecordSchema>;

export const AgentPresenceRecordType = createRecordType<AgentPresenceRecord>(
  "agent-presence",
  {
    createDefaultProperties: () => ({ meta: {}, nodeIds: [] }),
    scope: "presence",
    validator: createValidator(agentPresenceRecordSchema),
  }
);
