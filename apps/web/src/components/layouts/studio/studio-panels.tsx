import { createContext, type ReactNode, useContext, useState } from "react";
import { feedback } from "@/sound/interface-audio";

const navigatorKey = "punchpress.navigator.collapsed";
const Panels = createContext<ReturnType<typeof usePanelState> | null>(null);
const usePanelState = () => {
  const [layers, setLayers] = useState(true);
  const [inspector, setInspector] = useState(true);
  const [navigator, setNavigator] = useState(() => {
    try {
      return localStorage.getItem(navigatorKey) !== "true";
    } catch {
      return true;
    }
  });
  return {
    navigator,
    toggleNavigator: () => {
      setNavigator(!navigator);
      try {
        localStorage.setItem(navigatorKey, String(navigator));
      } catch {
        return;
      }
    },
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
