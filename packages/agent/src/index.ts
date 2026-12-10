// biome-ignore lint/performance/noBarrelFile: package root public API
export type { AgentIdentity } from "./agent-context";
export type { AgentHost, FrameImageRequest } from "./agent-host";
export { applyAgentEdit } from "./edit/apply-agent-edit";
export {
  AGENT_PRESENCE_TTL_MS,
  finishAgentPresence,
  getActiveAgentPresence,
} from "./presence/agent-presence";
export { readDocument, readNodes, readSelection } from "./read/read-document";
export { AGENT_INSTRUCTIONS } from "./tools/agent-guides";
export {
  agentToolDefinitions,
  handleToolCall,
  type ToolResult,
} from "./tools/handle-tool-call";
