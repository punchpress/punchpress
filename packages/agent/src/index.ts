// biome-ignore lint/performance/noBarrelFile: package root public API
export type { AgentIdentity } from "./agent-context";
export type { AgentHost, FrameImageRequest } from "./agent-host";
export { applyAgentEdit } from "./edit/apply-agent-edit";
export { finishWorking } from "./presence/agent-presence";
export { readDocument, readNodes, readSelection } from "./read/read-document";
export {
  createRoomAgentPeer,
  type RoomAgentPeer,
} from "./room/room-agent-peer";
export type { AgentPresence, AgentSession } from "./session/agent-session";
export { createLocalAgentSession } from "./session/local-agent-session";
export { AGENT_INSTRUCTIONS } from "./tools/agent-guides";
export {
  agentToolDefinitions,
  handleToolCall,
  type ToolResult,
} from "./tools/handle-tool-call";
