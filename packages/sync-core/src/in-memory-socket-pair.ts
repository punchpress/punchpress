// Mirrors tldraw `sync-core/src/test/TestSocketPair.ts`, wired straight to a
// SocketRoom so server-side peers need no network hop.
import type { UnknownRecord } from "@punchpress/store";
import type { ClientSentEvent, ServerSentEvent } from "./protocol";
import type { SocketRoom, WebSocketMinimal } from "./socket-room";
import {
  type PersistentClientSocket,
  type PersistentClientSocketStatus,
  type SocketStatusListener,
  SyncErrorCloseEventCode,
  SyncErrorCloseEventReason,
} from "./sync-client";

export class InMemorySocketPair<R extends UnknownRecord> {
  readonly clientSocket: PersistentClientSocket<
    ClientSentEvent<R>,
    ServerSentEvent<R>
  >;
  private connection = 0;
  private readonly messageListeners = new Set<
    (msg: ServerSentEvent<R>) => void
  >();
  private readonly room: SocketRoom<R>;
  private readonly sessionId: string;
  private serverSocket: WebSocketMinimal | null = null;
  private status: PersistentClientSocketStatus = "offline";
  private readonly statusListeners = new Set<SocketStatusListener>();

  constructor(room: SocketRoom<R>, sessionId: string) {
    this.room = room;
    this.sessionId = sessionId;
    const pair = this;
    this.clientSocket = {
      close: () => this.disconnect(),
      get connectionStatus() {
        return pair.status;
      },
      onReceiveMessage: (cb) => {
        this.messageListeners.add(cb);
        return () => this.messageListeners.delete(cb);
      },
      onStatusChange: (cb) => {
        this.statusListeners.add(cb);
        return () => this.statusListeners.delete(cb);
      },
      restart: () => {
        this.disconnect();
        this.connect();
      },
      sendMessage: (msg) => {
        if (this.status !== "online") {
          throw new Error("Tried to send before the socket was open");
        }

        const data = JSON.stringify(msg);
        const connection = this.connection;
        queueMicrotask(() => {
          if (connection === this.connection && this.serverSocket) {
            this.room.handleSocketMessage(
              this.sessionId,
              data,
              this.serverSocket
            );
          }
        });
      },
    };
  }

  get isConnected() {
    return this.status === "online";
  }

  connect() {
    if (this.status === "online") {
      return;
    }

    this.connection += 1;
    const connection = this.connection;
    const socket: WebSocketMinimal = {
      close: (code, reason) => {
        if (connection === this.connection) {
          this.handleServerClose(code, reason);
        }
      },
      readyState: 1,
      send: (data) => {
        queueMicrotask(() => {
          if (connection !== this.connection) {
            return;
          }

          const message = JSON.parse(data) as ServerSentEvent<R>;

          for (const cb of this.messageListeners) {
            cb(message);
          }
        });
      },
    };
    this.serverSocket = socket;
    this.room.handleSocketConnect({ sessionId: this.sessionId, socket });
    this.setStatus({ status: "online" });
  }

  disconnect() {
    if (this.status !== "online") {
      return;
    }

    const socket = this.serverSocket;
    this.dropConnection();
    this.room.handleSocketClose(this.sessionId, socket ?? undefined);
    this.setStatus({ status: "offline" });
  }

  private handleServerClose(code?: number, reason?: string) {
    this.dropConnection();
    this.setStatus(
      code === SyncErrorCloseEventCode
        ? {
            reason: reason ?? SyncErrorCloseEventReason.UNKNOWN_ERROR,
            status: "error",
          }
        : { status: "offline" }
    );
  }

  private dropConnection() {
    if (this.serverSocket) {
      (this.serverSocket as { readyState: number }).readyState = 3;
    }

    this.serverSocket = null;
    this.connection += 1;
  }

  private setStatus(event: Parameters<SocketStatusListener>[0]) {
    this.status = event.status;

    for (const cb of [...this.statusListeners]) {
      cb(event);
    }
  }
}
