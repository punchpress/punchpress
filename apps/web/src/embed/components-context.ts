import { createContext, useContext } from "react";
import type { PunchPressEditorComponents } from "./types";

export const ComponentsContext = createContext<
  Required<PunchPressEditorComponents>
>({
  ContextMenu: null,
  InFrontOfTheCanvas: null,
  SelectionToolbar: null,
  Toolbar: null,
});

export const useComponents = () => {
  return useContext(ComponentsContext);
};
