import { createContext } from "react";

export interface NewFileTabRequest {
  artboard?: {
    height: number;
    name?: string;
    width: number;
  };
  baseName?: string;
}

export const WorkspaceContext = createContext(null);
