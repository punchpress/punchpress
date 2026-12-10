import { createContext, useContext } from "react";
import type { PunchPressComponents } from "./types";

export const ComponentsContext = createContext<Required<PunchPressComponents>>({
  CommandMenu: null,
  InFrontOfTheCanvas: null,
  Inspector: null,
  ToolRail: null,
  TopBar: null,
  ZoomControl: null,
});

export const useComponents = () => {
  return useContext(ComponentsContext);
};
