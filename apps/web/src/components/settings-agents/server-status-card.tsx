import { ServerIcon } from "@/components/icons/system";

import { AddressRow } from "./address-row";
import { countConnectedAgents } from "./agent-row-state";
import { useAgentSetupContext } from "./agent-setup-context";
import { AgentTile } from "./agent-tile";
import { SettingsGroup } from "./settings-group";

export const ServerStatusCard = () => {
  const { loadError, snapshot } = useAgentSetupContext();

  if (!snapshot) {
    return (
      <SettingsGroup.Root>
        <SettingsGroup.Row>
          <AgentTile icon={ServerIcon} />
          <SettingsGroup.Text
            detail={loadError ?? "Checking the MCP server…"}
            title="MCP server"
          />
        </SettingsGroup.Row>
      </SettingsGroup.Root>
    );
  }

  return (
    <SettingsGroup.Root>
      <SettingsGroup.Row className="py-2.5">
        <AgentTile icon={ServerIcon} />
        <SettingsGroup.Text
          detail={formatConnectedCount(countConnectedAgents(snapshot))}
          title="The MCP server is running"
        />
      </SettingsGroup.Row>
      <AddressRow url={snapshot.url} />
    </SettingsGroup.Root>
  );
};

const formatConnectedCount = (count: number) => {
  if (count === 0) {
    return "No agent connected";
  }

  return count === 1 ? "1 agent connected" : `${count} agents connected`;
};
