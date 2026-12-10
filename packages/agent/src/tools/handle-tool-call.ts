import type { AgentIdentity } from "../agent-context";
import type { AgentHost } from "../agent-host";
import { AgentOpError } from "../edit/working-copy";
import { type AgentToolName, agentTools, type ToolContent } from "./agent-tools";
import { AgentToolError } from "./tool-error";

export interface ToolResult {
  content: ToolContent[];
  isError?: boolean;
}

// Paper's `handleToolCall` seam: transports (MCP over HTTP, Factory's tool
// registry, tests) hand a name and raw args here and get MCP-shaped content.
export const handleToolCall = async (
  host: AgentHost,
  agent: AgentIdentity,
  call: { name: string; args: unknown; documentId?: string }
): Promise<ToolResult> => {
  const tool = agentTools[call.name as AgentToolName];

  if (!tool) {
    return failure(`Unknown tool ${call.name}.`);
  }

  const args = tool.input.safeParse(call.args ?? {});

  if (!args.success) {
    return failure(args.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "));
  }

  try {
    const editor = host.getEditor(call.documentId);
    const run = tool.run as (call: unknown, args: unknown) => ToolContent[] | Promise<ToolContent[]>;
    return { content: await run({ agent, editor, host }, args.data) };
  } catch (error) {
    if (error instanceof AgentToolError || error instanceof AgentOpError) {
      return failure(error.message);
    }
    throw error;
  }
};

export const agentToolDefinitions = Object.entries(agentTools).map(([name, tool]) => ({
  description: tool.description,
  inputSchema: tool.input.toJSONSchema() as { type: "object" },
  name,
}));

const failure = (message: string): ToolResult => ({
  content: [{ text: message, type: "text" }],
  isError: true,
});
