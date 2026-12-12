import { randomUUID } from "node:crypto";
import {
  DESKTOP_EVENT_CHANNELS,
  DESKTOP_SEND_CHANNELS,
  type DesktopAgentBridgeRequest,
} from "@punchpress/desktop-ipc";
import type { WebContents } from "electron";
import { onDesktopSend, sendDesktopEvent } from "../typed-ipc.js";

const CALL_TIMEOUT_MS = 30_000;

export type AgentBridgeRequest = DesktopAgentBridgeRequest;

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

  onDesktopSend(
    DESKTOP_SEND_CHANNELS.agentToolResult,
    (event, requestId, reply) => {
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
        sendDesktopEvent(
          renderer,
          DESKTOP_EVENT_CHANNELS.agentToolCall,
          requestId,
          request
        );
      });
    },
  };
};

export type AgentToolBridge = ReturnType<typeof createAgentToolBridge>;
