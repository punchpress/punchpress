import type { DesktopAgentStatus } from "@punchpress/desktop-ipc";
import { AgentConnectStep } from "./agent-connect-step";
import { isAgentAdded, isAgentConnected } from "./agent-row-state";
import { FirstPromptStep } from "./first-prompt-step";

export const AgentDetailView = ({ agent }: { agent: DesktopAgentStatus }) => (
  <div className="space-y-3">
    {isAgentAdded(agent) && !isAgentConnected(agent) && (
      <p>Start a new session in {agent.name} to connect.</p>
    )}
    <AgentConnectStep agent={agent} />
    {!isAgentConnected(agent) && <FirstPromptStep />}
  </div>
);
