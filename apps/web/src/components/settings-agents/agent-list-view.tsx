import type { DesktopAgentId } from "@punchpress/desktop-ipc";
import { useState } from "react";
import { SettingsActionRow } from "../settings/settings-action-row";
import { SettingsHeader } from "../settings/settings-header";
import { AgentDetailView } from "./agent-detail-view";
import { AGENT_ICONS, OtherAgentsIcon } from "./agent-icons";
import { AgentStatus, AgentListStatus } from "./agent-list-row";
import { isAgentAdded, isAgentConnected } from "./agent-row-state";
import { useAgentSetupContext } from "./agent-setup-context";
import { ConnectedAgent } from "./connected-agent";
import { OtherAgentsView } from "./other-agents-view";
import { ServerStatusCard } from "./server-status-card";

type AgentKey = DesktopAgentId | "other";

export const AgentListView = () => {
  const { snapshot } = useAgentSetupContext();
  const [active, setActive] = useState<AgentKey | null>(null);
  const [last, setLast] = useState<AgentKey | null>(null);
  const selected = snapshot?.agents.find((agent) => agent.id === active);
  const clients = selected?.connectedClients ?? snapshot?.otherClients ?? [];
  if (snapshot && (active === "other" || selected)) {
    return (
      <>
        <SettingsHeader
          title={selected?.name ?? "Other agents"}
          back={{
            section: "Agents",
            autoFocus: true,
            onBack: () => {
              setLast(active);
              setActive(null);
            },
          }}
        />
        <div className="space-y-4 p-(--dialog-pad)">
          {clients.length > 0 && (
            <ConnectedAgent clients={clients} url={snapshot.url} />
          )}
          {selected ? (
            <AgentDetailView agent={selected} />
          ) : (
            clients.length === 0 && <OtherAgentsView url={snapshot.url} />
          )}
        </div>
      </>
    );
  }
  return (
    <>
      <SettingsHeader title="Agents" />
      <div className="space-y-4 p-(--dialog-pad)">
        <div data-setting="server">
          <ServerStatusCard />
        </div>
        {snapshot && (
          <div data-setting="agents" className="space-y-2">
            <h3>Local agents</h3>
            <div className="settings-list">
              {snapshot.agents.map((agent) => (
                <SettingsActionRow
                  key={agent.id}
                  icon={AGENT_ICONS[agent.id]}
                  name={agent.name}
                  autoFocus={last === agent.id}
                  onAction={() => setActive(agent.id)}
                  action={
                    isAgentAdded(agent) || isAgentConnected(agent)
                      ? "Manage"
                      : "Set up"
                  }
                  summary={<AgentStatus agent={agent} />}
                />
              ))}
              <SettingsActionRow
                icon={OtherAgentsIcon}
                name="Other agents"
                autoFocus={last === "other"}
                action={snapshot.otherClients.length ? "Manage" : "Set up"}
                onAction={() => setActive("other")}
                summary={
                  snapshot.otherClients.length > 0 ? (
                    <AgentListStatus
                      connectedTitle={snapshot.otherClients.join(", ")}
                      label="Connected"
                    />
                  ) : (
                    "Manual setup"
                  )
                }
              />
            </div>
          </div>
        )}
      </div>
    </>
  );
};
