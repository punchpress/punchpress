import type { DesktopAgentStatus } from "@punchpress/desktop-ipc";
import { isAgentAdded, isAgentConnected } from "./agent-row-state";
import { SettingsGroup } from "./settings-group";

export const AgentStatus = ({ agent }: { agent: DesktopAgentStatus }) => {
  if (isAgentConnected(agent)) {
    return (
      <AgentListStatus
        connectedTitle={agent.connectedClients.join(", ")}
        label="Connected"
      />
    );
  }
  return (
    <AgentListStatus label={isAgentAdded(agent) ? "Added" : "Not connected"} />
  );
};

export const AgentListStatus = ({
  label,
  connectedTitle,
}: {
  label: string;
  connectedTitle?: string;
}) => (
  <span
    title={connectedTitle}
    className="text-muted-foreground flex items-center gap-1.5 text-(length:--chrome-text-sm)"
  >
    {connectedTitle && <SettingsGroup.StatusDot />}
    {label}
  </span>
);
