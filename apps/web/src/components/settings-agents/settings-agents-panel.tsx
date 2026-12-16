import { AgentListView } from "./agent-list-view";
import { AgentSetupProvider } from "./agent-setup-context";

export const SettingsAgentsPanel = () => (
  <AgentSetupProvider>
    <AgentListView />
  </AgentSetupProvider>
);
