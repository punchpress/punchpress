import { useRef } from "react";
import { useElectronIpcEvent } from "@/hooks/use-electron-ipc-event";
import { useWorkspace } from "@/workspace/use-workspace";
import { loadDesktopAgentHandler } from "../idle-prefetch";

export const DesktopAgentBridge = () => {
  const workspace = useWorkspace();
  const latestWorkspace = useRef(workspace);
  latestWorkspace.current = workspace;
  const calls = useRef(new Map<string, AbortController>());

  useElectronIpcEvent(window.electron?.agentTools?.onCancel, (requestId) => {
    calls.current.get(requestId)?.abort();
  });

  useElectronIpcEvent(
    window.electron?.agentTools?.onRequest,
    async (requestId, request) => {
      const reply = window.electron?.agentTools?.reply;
      const controller = new AbortController();
      calls.current.set(requestId, controller);

      try {
        const { handleDesktopAgentRequest } = await loadDesktopAgentHandler();
        const value = await handleDesktopAgentRequest({
          getWorkspace: () => latestWorkspace.current,
          request,
          signal: controller.signal,
        });
        reply?.(
          requestId,
          value === undefined ? { ok: true } : { ok: true, value }
        );
      } catch (error) {
        reply?.(requestId, {
          error: error instanceof Error ? error.message : String(error),
          ok: false,
        });
      } finally {
        calls.current.delete(requestId);
      }
    }
  );

  return null;
};
