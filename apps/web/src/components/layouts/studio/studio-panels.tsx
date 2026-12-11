import { createContext, type ReactNode, useContext, useState } from "react";
import { feedback } from "@/sound/interface-audio";

const Panels = createContext<ReturnType<typeof usePanelState> | null>(null);
const usePanelState = () => {
  const [layers, setLayers] = useState(true);
  const [inspector, setInspector] = useState(true);
  return {
    layers,
    inspector,
    toggleLayers: () => {
      setLayers((v) => !v);
      feedback("clack");
    },
    toggleInspector: () => {
      setInspector((v) => !v);
      feedback("clack");
    },
  };
};
export const StudioPanels = ({ children }: { children: ReactNode }) => (
  <Panels.Provider value={usePanelState()}>{children}</Panels.Provider>
);
export const useStudioPanels = () => useContext(Panels);
