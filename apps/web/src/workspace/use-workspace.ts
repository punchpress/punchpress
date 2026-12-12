import { useContext } from "react";
import { WorkspaceContext } from "./workspace-context";
import type { WorkspaceContextValue } from "./workspace-types";

export const useWorkspace = (): WorkspaceContextValue => {
  const workspace = useContext(
    WorkspaceContext
  ) as WorkspaceContextValue | null;

  if (!workspace) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  }

  return workspace;
};
