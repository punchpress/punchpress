// Mirrors tldraw `sync-core/src/lib/RoomSession.ts`.
import type { UnknownRecord } from "@punchpress/store";
import type { ServerSentDataEvent } from "./protocol";
import type { RoomSocket } from "./sync-room";

export const RoomSessionState = {
  AwaitingConnectMessage: "awaiting-connect-message",
  AwaitingRemoval: "awaiting-removal",
  Connected: "connected",
} as const;

export type RoomSessionState =
  (typeof RoomSessionState)[keyof typeof RoomSessionState];

export const SESSION_START_WAIT_TIME = 10_000;
export const SESSION_REMOVAL_WAIT_TIME = 5000;
export const SESSION_IDLE_TIMEOUT = 20_000;

interface RoomSessionBase<R extends UnknownRecord> {
  presenceId: string | null;
  sessionId: string;
  socket: RoomSocket<R>;
}

export type RoomSession<R extends UnknownRecord> =
  | (RoomSessionBase<R> & {
      sessionStartTime: number;
      state: typeof RoomSessionState.AwaitingConnectMessage;
    })
  | (RoomSessionBase<R> & {
      cancellationTime: number;
      state: typeof RoomSessionState.AwaitingRemoval;
    })
  | (RoomSessionBase<R> & {
      debounceTimer: ReturnType<typeof setTimeout> | null;
      lastInteractionTime: number;
      outstandingDataMessages: ServerSentDataEvent<R>[];
      state: typeof RoomSessionState.Connected;
    });
