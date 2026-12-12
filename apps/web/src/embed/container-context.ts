import { createContext, useContext } from "react";

export const ContainerContext = createContext<HTMLDivElement | null>(null);

export const PortalHostContext = createContext<HTMLDivElement | null>(null);

export const useContainer = () => {
  const container = useContext(ContainerContext);

  if (!container) {
    throw new Error("useContainer must be used within PunchPressEditor");
  }

  return container;
};

export const usePortalContainer = () => {
  return useContext(PortalHostContext) ?? undefined;
};
