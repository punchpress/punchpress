import { AddressRow } from "./address-row";
import { OtherAgentsIcon } from "./agent-icons";
import { AgentSummaryCard } from "./agent-summary-card";
import { CodeSnippet } from "./code-snippet";
import { DetailHeader } from "./detail-header";
import { FirstPromptStep } from "./first-prompt-step";
import { SettingsGroup } from "./settings-group";
import { SetupStep } from "./setup-step";

export const OtherAgentsView = ({
  otherClients,
  url,
}: {
  otherClients: string[];
  url: string;
}) => {
  const isConnected = otherClients.length > 0;

  return (
    <>
      <DetailHeader title="Other Agents" />
      <AgentSummaryCard
        connectedTitle={isConnected ? otherClients.join(", ") : undefined}
        icon={OtherAgentsIcon}
        name="Other Agents"
        status={isConnected ? "Connected" : "Not connected"}
      />
      <div className="space-y-4">
        <SetupStep
          isDone
          number={1}
          title="Punch Press's MCP server is running"
        />
        <SetupStep
          isDone={false}
          number={2}
          title="Add Punch Press as an MCP server"
        >
          <SettingsGroup.Root>
            <AddressRow url={url} />
          </SettingsGroup.Root>
          <CodeSnippet
            copyLabel="Copy config snippet"
            hint="Or, for an agent that lists its servers under “mcpServers”:"
            text={formatServerSnippet(url)}
          />
        </SetupStep>
        <FirstPromptStep />
      </div>
    </>
  );
};

const formatServerSnippet = (url: string) => {
  return `"punchpress": ${JSON.stringify({ url }, null, 2)}`;
};
