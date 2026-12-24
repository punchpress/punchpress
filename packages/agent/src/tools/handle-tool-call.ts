import type { AgentIdentity } from "../agent-context";
import type { AgentHost } from "../agent-host";
import {
  type AgentToolName,
  agentTools,
  type ToolContent,
} from "./agent-tools";

export interface ToolResult {
  content: ToolContent[];
  isError?: boolean;
}

export const handleToolCall = async (
  host: AgentHost,
  agent: AgentIdentity,
  call: {
    name: string;
    args: unknown;
    documentId?: string;
    signal?: AbortSignal;
  }
): Promise<ToolResult> => {
  const tool = agentTools[call.name as AgentToolName];

  if (!tool) {
    return failure(`Unknown tool ${call.name}.`);
  }

  const args = tool.input.safeParse(call.args ?? {});

  if (!args.success) {
    return failure(
      args.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")
    );
  }

  try {
    const session = host.getSession(agent, call.documentId);
    const run = tool.run as (
      call: unknown,
      args: unknown
    ) => ToolContent[] | Promise<ToolContent[]>;
    return {
      content: await run(
        {
          agent,
          host,
          session,
          signal: call.signal ?? new AbortController().signal,
        },
        args.data
      ),
    };
  } catch (error) {
    if (error instanceof Error) {
      return failure(error.message);
    }
    throw error;
  }
};

export interface AgentToolDefinition {
  description: string;
  inputSchema: { type: "object" };
  name: string;
  timeoutMs?: number;
}

export const listAgentTools = (
  imageTools: AgentHost["imageTools"] = {}
): AgentToolDefinition[] =>
  Object.entries(agentTools)
    .filter(
      ([, tool]) => !("requires" in tool) || Boolean(imageTools[tool.requires])
    )
    .map(([name, tool]) => ({
      description: tool.description,
      inputSchema: tool.input.toJSONSchema() as { type: "object" },
      name,
      ...("timeoutMs" in tool ? { timeoutMs: tool.timeoutMs } : {}),
    }));

const failure = (message: string): ToolResult => ({
  content: [{ text: message, type: "text" }],
  isError: true,
});
