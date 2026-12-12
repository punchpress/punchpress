import type { DesktopAgentStatus } from "@punchpress/desktop-ipc";
import { AGENT_ICONS, OtherAgentsIcon } from "./agent-icons";
import { AgentListRow, AgentListStatus } from "./agent-list-row";
import { isAgentAdded, isAgentConnected } from "./agent-row-state";
import { useAgentSetupContext } from "./agent-setup-context";
import { ServerStatusCard } from "./server-status-card";
import { SettingsGroup } from "./settings-group";

export const AgentListView = () => {
  const { setView, snapshot } = useAgentSetupContext();

  return (
    <>
      <div className="space-y-1">
        <h2 className="text-foreground text-(length:--dialog-title-text) font-semibold">
          Agents
        </h2>
        <p className="text-muted-foreground text-(length:--chrome-text)">
          Let coding agents edit your Punch Press documents.
        </p>
      </div>
      <ServerStatusCard />
      {snapshot ? (
        <div className="space-y-2">
          <SettingsGroup.SectionTitle>Coding Agents</SettingsGroup.SectionTitle>
          <SettingsGroup.Root>
            {snapshot.agents.map((agent) => (
              <AgentListRow
                icon={AGENT_ICONS[agent.id]}
                key={agent.id}
                name={agent.name}
                onOpen={() => setView({ agentId: agent.id, kind: "agent" })}
              >
                <AgentStatus agent={agent} />
              </AgentListRow>
            ))}
            <AgentListRow
              icon={OtherAgentsIcon}
              name="Other Agents"
              onOpen={() => setView({ kind: "other" })}
            >
              {snapshot.otherClients.length > 0 ? (
                <AgentListStatus
                  connectedTitle={snapshot.otherClients.join(", ")}
                  label="Connected"
                />
              ) : null}
            </AgentListRow>
          </SettingsGroup.Root>
        </div>
      ) : null}
    </>
  );
};

const AgentStatus = ({ agent }: { agent: DesktopAgentStatus }) => {
  if (isAgentConnected(agent)) {
    return (
      <AgentListStatus
        connectedTitle={agent.connectedClients.join(", ")}
        label="Connected"
      />
    );
  }

  return isAgentAdded(agent) ? <AgentListStatus label="Added" /> : null;
};
