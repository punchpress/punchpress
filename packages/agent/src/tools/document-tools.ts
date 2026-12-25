import { z } from "zod";
import { readDocument } from "../read/read-document";
import type { AgentSession } from "../session/agent-session";
import { error, json, type ToolCall } from "./tool-helpers";

const openInput = z.object({
  path: z
    .string()
    .min(1)
    .optional()
    .describe("Absolute path of a .design file on this computer."),
  create: z
    .boolean()
    .optional()
    .describe("Start a new blank file at path. Fails if one is there."),
});

export const describeDocument = (
  { host }: ToolCall,
  session: AgentSession
) => ({
  ...(host.documents
    ? { document: host.documents.describe(session.editor) }
    : {}),
  ...readDocument(session),
});

// WARNING: Keep timeoutMs above what a full-size print document takes to read or write, or the agent is told a save failed that then lands (2026-12).
export const documentTools = {
  open_document: {
    description:
      "Open a .design file by path, or start a new one with create: true (folders are made, an existing file is never replaced). It gets its own tab, the person's documents stay as they are, and all your later calls work in it even when the person switches tabs. One document at a time: open another to move on, or omit path to return to the document the person has open. Returns what read_document returns.",
    input: openInput,
    requires: "documents",
    timeoutMs: 120_000,
    run: async (call: ToolCall, args: z.infer<typeof openInput>) => {
      if (!call.host.documents) return error("This host cannot open files.");
      if (args.create && !args.path) return error("create needs a path.");
      return json(
        describeDocument(call, await call.host.documents.open(call.agent, args))
      );
    },
  },
  save_document: {
    description:
      "Write the document to its file and return the path. Edits live only in the open window until you save. Saves everything in the document, the person's unsaved changes included.",
    input: z.object({}),
    requires: "documents",
    timeoutMs: 120_000,
    run: async ({ host, session }: ToolCall) => {
      if (!host.documents) return error("This host cannot save files.");
      return json(await host.documents.save(session.editor));
    },
  },
} as const;
