// A call the agent got wrong: returned as an MCP tool error, not thrown
// through the transport.
export class AgentToolError extends Error {}
