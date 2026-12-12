import { createContext } from "react";
import type { WorkspaceContextValue } from "./workspace-types";

export interface NewFileTabRequest {
  artboard?: {
    height: number;
    name?: string;
    width: number;
  };
  baseName?: string;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(
  null
);
