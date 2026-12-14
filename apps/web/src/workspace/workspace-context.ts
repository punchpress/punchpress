import { createContext } from "react";
import type { WorkspaceContextValue } from "./workspace-types";

export interface NewFileTabRequest {
  artboards?: {
    background: string | null;
    x: number;
    y: number;
    height: number;
    name: string;
    width: number;
  }[];
  baseName?: string;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(
  null
);
