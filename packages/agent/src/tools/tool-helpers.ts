import type { Editor } from "@punchpress/engine";
import { z } from "zod";
import type { AgentIdentity } from "../agent-context";
import type { AgentHost } from "../agent-host";
import type { AgentSession } from "../session/agent-session";
import { AgentToolError } from "./tool-error";

export interface ToolCall {
  agent: AgentIdentity;
  host: AgentHost;
  session: AgentSession;
  signal: AbortSignal;
}

export type ToolContent =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: "image/png" };

export const detail = z
  .enum(["summary", "full"])
  .optional()
  .describe(
    "summary omits contours and paint stacks, includes conservative inkBounds with effects. full (default) returns record fields."
  );

export const target = {
  frame: z
    .string()
    .optional()
    .describe(
      "Frame id. Omitted: the frame holding the selection, else the only frame."
    ),
};

export const text = (value: string): ToolContent[] => [
  { text: value, type: "text" },
];

export const json = (value: unknown) => text(JSON.stringify(value));

export const error = (message: string): never => {
  throw new AgentToolError(message);
};

export const assertNotEditingText = (editor: Editor) => {
  if (editor.tools.textEditing.nodeId) {
    throw new AgentToolError(
      "busy: the person is editing text; retry shortly."
    );
  }
};
