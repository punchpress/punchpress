import { randomUUID } from "node:crypto";
import {
  DESKTOP_EVENT_CHANNELS,
  DESKTOP_SEND_CHANNELS,
  type DesktopAgentBridgeRequest,
} from "@punchpress/desktop-ipc";
import type { WebContents } from "electron";
import { onDesktopSend, sendDesktopEvent } from "../typed-ipc.js";

// WARNING: Keep this above FETCH_TIMEOUT_MS in load-image.ts, or an edit commits after the agent was told it failed. Slower tools declare their own timeoutMs (2026-12).
const CALL_TIMEOUT_MS = 30_000;

export type AgentBridgeRequest = DesktopAgentBridgeRequest;

interface Pending {
  reject: (error: Error) => void;
  resolve: (value: unknown) => void;
  settle: () => void;
}

export const createAgentToolBridge = (
  getRenderer: () => WebContents | null
) => {
  const pending = new Map<string, Pending>();

  const rejectAll = (reason: string) => {
    for (const call of pending.values()) {
      call.settle();
      call.reject(new Error(reason));
    }
  };

  onDesktopSend(
    DESKTOP_SEND_CHANNELS.agentToolResult,
    (event, requestId, reply) => {
      const call = pending.get(requestId);

      if (!call || event.sender !== getRenderer()) {
        return;
      }

      call.settle();

      if (reply.ok) {
        call.resolve(reply.value);
      } else {
        call.reject(new Error(reply.error ?? "The editor failed the call."));
      }
    }
  );

  const watched = new WeakSet<WebContents>();

  return {
    request: (
      request: AgentBridgeRequest,
      {
        signal,
        timeoutMs = CALL_TIMEOUT_MS,
      }: { signal?: AbortSignal; timeoutMs?: number } = {}
    ): Promise<unknown> => {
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
        const stop = (reason: string) => {
          settle();
          if (!renderer.isDestroyed()) {
            sendDesktopEvent(
              renderer,
              DESKTOP_EVENT_CHANNELS.agentToolCancel,
              requestId
            );
          }
          reject(new Error(reason));
        };
        const cancel = () => stop("The agent canceled the call.");
        const timer = setTimeout(
          () => stop(`The editor did not answer within ${timeoutMs / 1000} s.`),
          timeoutMs
        );
        const settle = () => {
          clearTimeout(timer);
          signal?.removeEventListener("abort", cancel);
          pending.delete(requestId);
        };

        if (signal?.aborted) {
          clearTimeout(timer);
          reject(new Error("The agent canceled the call."));
          return;
        }

        signal?.addEventListener("abort", cancel, { once: true });
        pending.set(requestId, { reject, resolve, settle });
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
