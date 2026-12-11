import { AgentDetailView } from "./agent-detail-view";
import { AgentListView } from "./agent-list-view";
import {
  AgentSetupProvider,
  useAgentSetupContext,
} from "./agent-setup-context";
import { OtherAgentsView } from "./other-agents-view";

export const SettingsAgentsPanel = () => {
  return (
    <AgentSetupProvider>
      <AgentsPanelView />
    </AgentSetupProvider>
  );
};

const AgentsPanelView = () => {
  const { snapshot, view } = useAgentSetupContext();

  if (snapshot && view.kind === "other") {
    return (
      <OtherAgentsView
        otherClients={snapshot.otherClients}
        url={snapshot.url}
      />
    );
  }

  const agent =
    view.kind === "agent"
      ? snapshot?.agents.find((candidate) => candidate.id === view.agentId)
      : undefined;

  return agent ? <AgentDetailView agent={agent} /> : <AgentListView />;
};
