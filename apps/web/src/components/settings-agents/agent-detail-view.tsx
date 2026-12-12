import type { DesktopAgentStatus } from "@punchpress/desktop-ipc";
import { AgentConnectStep } from "./agent-connect-step";
import { AGENT_ICONS } from "./agent-icons";
import { isAgentAdded, isAgentConnected } from "./agent-row-state";
import { AgentSummaryCard } from "./agent-summary-card";
import { DetailHeader } from "./detail-header";
import { FirstPromptStep } from "./first-prompt-step";
import { SetupStep } from "./setup-step";

export const AgentDetailView = ({ agent }: { agent: DesktopAgentStatus }) => {
  return (
    <>
      <DetailHeader title={agent.name} />
      <AgentSummaryCard
        connectedTitle={
          isAgentConnected(agent)
            ? agent.connectedClients.join(", ")
            : undefined
        }
        icon={AGENT_ICONS[agent.id]}
        name={agent.name}
        status={getSummaryStatus(agent)}
      />
      <div className="space-y-4">
        <SetupStep
          isDone
          number={1}
          title="Punch Press's MCP server is running"
        />
        <AgentConnectStep agent={agent} />
        <FirstPromptStep />
      </div>
    </>
  );
};

const getSummaryStatus = (agent: DesktopAgentStatus) => {
  if (isAgentConnected(agent)) {
    return "Connected";
  }

  return isAgentAdded(agent)
    ? `Added. Start a new session in ${agent.name} to connect.`
    : "Not connected";
};
