import { createContext, type ReactNode, useContext } from "react";
import { useAgentSetup } from "@/platform/agent/use-agent-setup";

const AgentSetupContext = createContext<ReturnType<
  typeof useAgentSetup
> | null>(null);

export const AgentSetupProvider = ({ children }: { children: ReactNode }) => {
  const panelState = useAgentSetup();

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
