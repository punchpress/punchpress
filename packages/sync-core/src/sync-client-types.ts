import type { Store, UnknownRecord } from "@punchpress/store";
import type { ClientSentEvent, ServerSentEvent } from "./protocol";
import type { SyncClient } from "./sync-client";

export const SyncErrorCloseEventCode = 4099 as const;

export const SyncErrorCloseEventReason = {
  CLIENT_TOO_OLD: "CLIENT_TOO_OLD",
  FORBIDDEN: "FORBIDDEN",
  INVALID_RECORD: "INVALID_RECORD",
  MESSAGE_TOO_LARGE: "MESSAGE_TOO_LARGE",
  NOT_AUTHENTICATED: "NOT_AUTHENTICATED",
  NOT_FOUND: "NOT_FOUND",
  RATE_LIMITED: "RATE_LIMITED",
  ROOM_FULL: "ROOM_FULL",
  SERVER_TOO_OLD: "SERVER_TOO_OLD",
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
} as const;

export type SyncErrorCloseEventReason =
  (typeof SyncErrorCloseEventReason)[keyof typeof SyncErrorCloseEventReason];

export class SyncError extends Error {
  readonly reason: SyncErrorCloseEventReason;

  constructor(message: string, reason: SyncErrorCloseEventReason) {
    super(message);
    this.reason = reason;
  }
}

export type SubscribingFn<T> = (cb: (value: T) => void) => () => void;

export type SocketStatusChangeEvent =
  | { status: "online" | "offline" }
  | { reason: string; status: "error" };

export type SocketStatusListener = (event: SocketStatusChangeEvent) => void;

export type PersistentClientSocketStatus = "online" | "offline" | "error";

export interface PersistentClientSocket<
  ClientSentMessage extends object = object,
  ServerSentMessage extends object = object,
> {
  close(): void;
  readonly connectionStatus: PersistentClientSocketStatus;
  onReceiveMessage: SubscribingFn<ServerSentMessage>;
  onStatusChange: SubscribingFn<SocketStatusChangeEvent>;
  restart(): void;
  sendMessage(msg: ClientSentMessage): void;
}

export interface Observable<T> {
  get(): T;
  subscribe(cb: () => void): () => void;
}

export interface SyncClientConfig<R extends UnknownRecord> {
  fps?: number;
  isBusy?: () => boolean;
  onAfterConnect?: (client: SyncClient<R>) => void;
  onRemoteUpdate?: (change: [R, R], hasLocalPush: boolean) => void;
  onLoad: (client: SyncClient<R>) => void;
  onSyncError: (reason: string) => void;
  presence?: Observable<R | null>;
  socket: PersistentClientSocket<ClientSentEvent<R>, ServerSentEvent<R>>;
  store: Store<R>;
}

export type ConnectEvent<R extends UnknownRecord> = Extract<
  ServerSentEvent<R>,
  { type: "connect" }
>;
