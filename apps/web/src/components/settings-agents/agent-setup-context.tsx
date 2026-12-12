import type { DesktopAgentId } from "@punchpress/desktop-ipc";
import { createContext, type ReactNode, useContext, useState } from "react";
import { useAgentSetup } from "@/platform/agent/use-agent-setup";

export type AgentsView =
  | { kind: "list" }
  | { kind: "agent"; agentId: DesktopAgentId }
  | { kind: "other" };

const useAgentsPanelState = () => {
  const agentSetup = useAgentSetup();
  const [view, setView] = useState<AgentsView>({ kind: "list" });

  return { ...agentSetup, setView, view };
};

const AgentSetupContext = createContext<ReturnType<
  typeof useAgentsPanelState
> | null>(null);

export const AgentSetupProvider = ({ children }: { children: ReactNode }) => {
  const panelState = useAgentsPanelState();

  return (
    <AgentSetupContext.Provider value={panelState}>
      {children}
    </AgentSetupContext.Provider>
  );
};

export const useAgentSetupContext = () => {
  const panelState = useContext(AgentSetupContext);

  if (!panelState) {
    throw new Error("useAgentSetupContext must be used in AgentSetupProvider");
  }

  return panelState;
};
