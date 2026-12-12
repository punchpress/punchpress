import { randomUUID } from "node:crypto";
import { ipcMain, type WebContents } from "electron";
import {
  AGENT_TOOL_CALL_CHANNEL,
  AGENT_TOOL_RESULT_CHANNEL,
} from "../desktop-channels.js";

const CALL_TIMEOUT_MS = 30_000;

export type AgentBridgeRequest =
  | { kind: "config" }
  | {
      kind: "call";
      agent: { id: string; name: string };
      name: string;
      args: unknown;
    }
  | { kind: "session-closed"; agent: { id: string; name: string } };

interface Pending {
  reject: (error: Error) => void;
  resolve: (value: unknown) => void;
  timer: NodeJS.Timeout;
}

// Paper's `bridge.call`: the MCP server lives in main, the editor in the
// renderer. Each request gets an id and one reply; a window that is gone,
// reloading, or silent fails the call instead of hanging the agent.
export const createAgentToolBridge = (
  getRenderer: () => WebContents | null
) => {
  const pending = new Map<string, Pending>();

  const rejectAll = (reason: string) => {
    for (const [requestId, call] of pending) {
      clearTimeout(call.timer);
      call.reject(new Error(reason));
      pending.delete(requestId);
    }
  };

  ipcMain.on(
    AGENT_TOOL_RESULT_CHANNEL,
    (
      event,
      requestId: string,
      reply: { ok: boolean; value?: unknown; error?: string }
    ) => {
      const call = pending.get(requestId);

      if (!call || event.sender !== getRenderer()) {
        return;
      }

      clearTimeout(call.timer);
      pending.delete(requestId);

      if (reply.ok) {
        call.resolve(reply.value);
      } else {
        call.reject(new Error(reply.error ?? "The editor failed the call."));
      }
    }
  );

  const watched = new WeakSet<WebContents>();

  return {
    request: (request: AgentBridgeRequest): Promise<unknown> => {
      const renderer = getRenderer();

      if (!renderer || renderer.isDestroyed()) {
        return Promise.reject(
          new Error("Punch Press has no open window. Open one and retry.")
        );
      }

      if (!watched.has(renderer)) {
        watched.add(renderer);
        renderer.on("did-start-navigation", (details) => {
          if (details.isMainFrame && !details.isSameDocument) {
            rejectAll("The editor reloaded during the call. Retry.");
          }
        });
        renderer.on("render-process-gone", () =>
          rejectAll("The editor crashed during the call. Retry.")
        );
        renderer.on("destroyed", () =>
          rejectAll("The window closed during the call.")
        );
      }

      const requestId = randomUUID();

      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(requestId);
          reject(new Error("The editor did not answer within 30 s."));
        }, CALL_TIMEOUT_MS);

        pending.set(requestId, { reject, resolve, timer });
        renderer.send(AGENT_TOOL_CALL_CHANNEL, requestId, request);
      });
    },
  };
};

export type AgentToolBridge = ReturnType<typeof createAgentToolBridge>;
