import { answerComment, readComments, writeComment } from "@punchpress/engine";
import { z } from "zod";
import type { AgentSession } from "../session/agent-session";
import { error, json, type ToolCall } from "./tool-helpers";

export const commentTools = {
  read_comments: {
    description:
      "The person's comment threads: number, status (open, fixing, fixed, resolved), anchor in frame-local coordinates, the anchored layer, and every comment oldest first. Defaults to open and fixing threads.",
    input: z.object({
      status: z.enum(["open", "fixing", "fixed", "resolved", "all"]).optional(),
    }),
    run: (
      { session }: ToolCall,
      args: { status?: "open" | "fixing" | "fixed" | "resolved" | "all" }
    ) => json(readComments(session.editor, args)),
  },
  answer_comment: {
    description:
      "Reply to a thread and/or set its work status: `fixing` while you work on it, `fixed` when done (the person reviews and resolves), `open` to hand it back. Agents cannot resolve.",
    input: z.object({
      number: z
        .number()
        .int()
        .positive()
        .describe("Thread number from read_comments."),
      reply: z.string().min(1).optional(),
      status: z.enum(["open", "fixing", "fixed"]).optional(),
    }),
    run: (
      { agent, session }: ToolCall,
      args: {
        number: number;
        reply?: string;
        status?: "open" | "fixing" | "fixed";
      }
    ) =>
      commentResult(
        session,
        answerComment(
          session.editor,
          { ...args, agentName: agent.name },
          session.commit
        )
      ),
  },
  write_comment: {
    description:
      "Start a new comment thread for the person: on a layer (`nodeId`), at a frame-local point (`x`, `y`), or over a frame-local region (`x`, `y`, `w`, `h`). `frameId` defaults to the frame under the point.",
    input: z.object({
      target: z.union([
        z.object({ nodeId: z.string().min(1) }),
        z.object({
          frameId: z.string().optional(),
          x: z.number(),
          y: z.number(),
          w: z.number().positive(),
          h: z.number().positive(),
        }),
        z.object({
          frameId: z.string().optional(),
          x: z.number(),
          y: z.number(),
        }),
      ]),
      text: z.string().min(1),
    }),
    run: (
      { agent, session }: ToolCall,
      args: {
        target: Parameters<typeof writeComment>[1]["target"];
        text: string;
      }
    ) =>
      commentResult(
        session,
        writeComment(
          session.editor,
          { agentName: agent.name, target: args.target, text: args.text },
          session.commit
        )
      ),
  },
} as const;

const commentResult = async (
  session: AgentSession,
  result: { ok: true } | { ok: false; refusal: string }
) => {
  if ("refusal" in result) {
    return error(`Refused: ${result.refusal}.`);
  }

  await session.settle?.();
  return json(result);
};
