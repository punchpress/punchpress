import type { DesktopAgentStatus } from "@punchpress/desktop-ipc";
import { AgentConnectAction } from "./agent-connect-action";
import { AgentFallback } from "./agent-fallback";
import {
  type AgentConnectState,
  getAgentConnectState,
  isAgentConnected,
} from "./agent-row-state";
import { useAgentSetupContext } from "./agent-setup-context";
import { SettingsGroup } from "./settings-group";
import { SetupStep } from "./setup-step";

export const AgentConnectStep = ({ agent }: { agent: DesktopAgentStatus }) => {
  const { edits } = useAgentSetupContext();
  const state = getAgentConnectState(agent);
  const editState = edits[agent.id];

  const configuration = (
    <>
      <SettingsGroup.Root>
        <SettingsGroup.Row className="py-2.5">
          <SettingsGroup.Text
            detail={
              <ConfigDetail configPath={agent.configPath} state={state} />
            }
            title="MCP configuration"
          />
          <AgentConnectAction agent={agent} />
        </SettingsGroup.Row>
      </SettingsGroup.Root>
      {editState?.kind === "failed" ? (
        <p className="text-destructive-foreground px-1 text-(length:--chrome-text-sm)">
          {editState.message}
        </p>
      ) : null}
    </>
  );
  if (isAgentConnected(agent)) return configuration;
  return (
    <SetupStep
      isDone={state.kind === "added"}
      number={1}
      title={`Connect to ${agent.name}`}
    >
      {configuration}
      {state.kind === "added" ? null : <AgentFallback agent={agent} />}
    </SetupStep>
  );
};

const ConfigDetail = ({
  configPath,
  state,
}: {
  configPath: string;
  state: AgentConnectState;
}) => {
  switch (state.kind) {
    case "broken":
      return (
        <span className="text-destructive-foreground">{state.message}</span>
      );
    case "added":
      return <>Listed in {configPath}</>;
    case "stale":
      return <>Listed in {configPath} with an old address</>;
    case "not-added":
      return <>Writes to {configPath}</>;
  }
};
