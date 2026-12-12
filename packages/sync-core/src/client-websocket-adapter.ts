import type { UnknownRecord } from "@punchpress/store";
import type { ClientSentEvent, ServerSentEvent } from "./protocol";
import {
  type PersistentClientSocket,
  type PersistentClientSocketStatus,
  type SocketStatusListener,
  SyncErrorCloseEventCode,
  SyncErrorCloseEventReason,
} from "./sync-client";
import {
  ReconnectManager,
  WebSocketReadyState,
} from "./websocket-reconnect-manager";

export class ClientWebSocketAdapter<
  R extends UnknownRecord = UnknownRecord,
> implements PersistentClientSocket<ClientSentEvent<R>, ServerSentEvent<R>> {
  ws: WebSocket | null = null;
  isDisposed = false;
  private readonly reconnectManager: ReconnectManager;
  private status: PersistentClientSocketStatus | "initial" = "initial";
  private readonly messageListeners = new Set<
    (msg: ServerSentEvent<R>) => void
  >();
  private readonly statusListeners = new Set<SocketStatusListener>();

  constructor(getUri: () => Promise<string> | string) {
    this.reconnectManager = new ReconnectManager(this, getUri);
  }

  get connectionStatus(): PersistentClientSocketStatus {
    return this.status === "initial" ? "offline" : this.status;
  }

  close() {
    this.isDisposed = true;
    this.reconnectManager.close();
    const ws = this.ws;
    this.ws = null;
    ws?.close();
    this.status = "offline";
  }

  sendMessage(msg: ClientSentEvent<R>) {
    assert(!this.isDisposed, "Tried to send message on a disposed socket");

    if (!this.ws) {
      return;
    }

    if (this.connectionStatus === "online") {
      this.ws.send(JSON.stringify(msg));
    } else {
      console.warn(`Tried to send message while ${this.connectionStatus}`);
    }
  }

  onReceiveMessage(cb: (msg: ServerSentEvent<R>) => void) {
    assert(
      !this.isDisposed,
      "Tried to add message listener on a disposed socket"
    );
    this.messageListeners.add(cb);
    return () => {
      this.messageListeners.delete(cb);
    };
  }

  onStatusChange(cb: SocketStatusListener) {
    assert(
      !this.isDisposed,
      "Tried to add status listener on a disposed socket"
    );
    this.statusListeners.add(cb);
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  restart() {
    assert(!this.isDisposed, "Tried to restart a disposed socket");
    this.closeSocket();
    this.reconnectManager.maybeReconnected();
  }

  setNewSocket(ws: WebSocket) {
    assert(
      !this.isDisposed,
      "Tried to set a new websocket on a disposed socket"
    );
    assert(
      this.ws === null ||
        this.ws.readyState === WebSocketReadyState.CLOSED ||
        this.ws.readyState === WebSocketReadyState.CLOSING,
      `Tried to set a new websocket when the existing one was ${this.ws?.readyState}`
    );
    let didOpen = false;

    ws.onopen = () => {
      didOpen = true;
      this.handleConnect();
    };
    ws.onclose = (event: CloseEvent) => {
      if (this.ws === ws) {
        this.handleDisconnect("closed", event.code, didOpen, event.reason);
      }
    };
    ws.onerror = () => {
      if (this.ws === ws) {
        this.handleDisconnect("closed");
      }
    };
    ws.onmessage = (event) => {
      let parsed: ServerSentEvent<R>;

      try {
        parsed = JSON.parse(event.data.toString());
      } catch {
        console.warn(
          "Received malformed WebSocket message. Restarting the connection."
        );
        this.restart();
        return;
      }

      for (const cb of this.messageListeners) {
        cb(parsed);
      }
    };
    this.ws = ws;
  }

  closeSocket() {
    if (this.ws === null) {
      return;
    }

    this.ws.close();
    this.ws = null;
    this.handleDisconnect("manual");
  }

  private handleConnect() {
    this.status = "online";

    for (const cb of this.statusListeners) {
      cb({ status: "online" });
    }

    this.reconnectManager.connected();
  }

  private handleDisconnect(
    reason: "closed" | "manual",
    closeCode?: number,
    didOpen?: boolean,
    closeReason?: string
  ) {
    const newStatus =
      reason === "closed" && closeCode === SyncErrorCloseEventCode
        ? "error"
        : "offline";

    if (closeCode === 1006 && !didOpen) {
      console.warn(
        "Could not open WebSocket connection. Check that the URL supports websockets."
      );
    }

    if (
      this.connectionStatus !== newStatus &&
      !(newStatus === "error" && this.connectionStatus === "offline")
    ) {
      this.status = newStatus;

      for (const cb of this.statusListeners) {
        cb(
          newStatus === "error"
            ? {
                reason: closeReason || SyncErrorCloseEventReason.UNKNOWN_ERROR,
                status: "error",
              }
            : { status: newStatus }
        );
      }
    }

    this.reconnectManager.disconnected();
  }
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}
