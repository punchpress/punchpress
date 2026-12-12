import type {
  StoreSchema,
  StoreSnapshot,
  UnknownRecord,
} from "@punchpress/store";
import type { ServerSentEvent } from "./protocol";
import type { SocketRoom } from "./socket-room";
import type { RoomSnapshot, RoomSocket, ValidateChanges } from "./sync-room";
import type { SyncStorage } from "./sync-storage";

export interface SyncLog {
  error?(...args: unknown[]): void;
  warn?(...args: unknown[]): void;
}

export interface WebSocketMinimal {
  addEventListener?: (
    type: "message" | "close" | "error",
    listener: (event: any) => void
  ) => void;
  close: (code?: number, reason?: string) => void;
  readonly readyState: number;
  removeEventListener?: (
    type: "message" | "close" | "error",
    listener: (event: any) => void
  ) => void;
  send: (data: string) => void;
}

export interface SocketRoomOptions<R extends UnknownRecord> {
  clientTimeout?: number;
  initialSnapshot?: RoomSnapshot | StoreSnapshot<R>;
  log?: SyncLog;
  onDataChange?: () => void;
  onSessionRemoved?: (
    room: SocketRoom<R>,
    args: { numSessionsRemaining: number; sessionId: string }
  ) => void;
  schema: StoreSchema<R>;
  storage?: SyncStorage<R>;
  validateChanges?: ValidateChanges<R>;
}

export const toRoomSocket = <R extends UnknownRecord>(
  ws: WebSocketMinimal
): RoomSocket<R> => ({
  close: (code, reason) => ws.close(code, reason),
  get isOpen() {
    return ws.readyState === 1;
  },
  sendMessage: (message: ServerSentEvent<R>) =>
    ws.send(JSON.stringify(message)),
});
