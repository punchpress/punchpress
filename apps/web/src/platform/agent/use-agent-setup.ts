import type {
  DesktopAgentId,
  DesktopAgentSetupSnapshot,
} from "@punchpress/desktop-ipc";
import { useCallback, useEffect, useRef, useState } from "react";

export type AgentEditOperation = "add" | "remove";

export type AgentEditState =
  | { kind: "pending"; operation: AgentEditOperation }
  | { kind: "failed"; message: string };

export const useAgentSetup = () => {
  const [snapshot, setSnapshot] = useState<DesktopAgentSetupSnapshot | null>(
    null
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [edits, setEdits] = useState<
    Partial<Record<DesktopAgentId, AgentEditState>>
  >({});
  const latestRequestRef = useRef(0);

  const refetch = useCallback(async () => {
    const bridge = window.electron?.agents;

    if (!bridge) {
      return;
    }

    latestRequestRef.current += 1;
    const requestId = latestRequestRef.current;

    try {
      const nextSnapshot = await bridge.getStatus();

      if (requestId === latestRequestRef.current) {
        setSnapshot(nextSnapshot);
        setLoadError(null);
      }
    } catch (error) {
      if (requestId === latestRequestRef.current) {
        setLoadError(getErrorMessage(error));
      }
    }
  }, []);

  useEffect(() => {
    void refetch();
    const unsubscribe = window.electron?.agents?.onChange(refetch);
    window.addEventListener("focus", refetch);

    return () => {
      unsubscribe?.();
      window.removeEventListener("focus", refetch);
    };
  }, [refetch]);

  const edit = async (
    agentId: DesktopAgentId,
    operation: AgentEditOperation
  ) => {
    const bridge = window.electron?.agents;

    if (!bridge) {
      return;
    }

    setEdits((current) => ({
      ...current,
      [agentId]: { kind: "pending", operation },
    }));

    let nextState: AgentEditState | undefined;

    try {
      const result = await bridge[operation](agentId);
      nextState =
        "message" in result
          ? { kind: "failed", message: result.message }
          : undefined;
    } catch (error) {
      nextState = { kind: "failed", message: getErrorMessage(error) };
    }

    setEdits((current) => ({ ...current, [agentId]: nextState }));
    await refetch();
  };

  return { edit, edits, loadError, snapshot };
};

const getErrorMessage = (error: unknown) => {
  return error instanceof Error ? error.message : String(error);
};
