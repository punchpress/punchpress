// Mirrors tldraw `sync-core/src/lib/ClientWebSocketAdapter.ts`.
import type { UnknownRecord } from "@punchpress/store";
import type { ClientSentEvent, ServerSentEvent } from "./protocol";
import {
  type PersistentClientSocket,
  type PersistentClientSocketStatus,
  type SocketStatusListener,
  SyncErrorCloseEventCode,
  SyncErrorCloseEventReason,
} from "./sync-client";

// Kept local: page teardown can leave the `WebSocket` global undefined.
const ReadyState = { CLOSED: 3, CLOSING: 2, CONNECTING: 0, OPEN: 1 } as const;

const ACTIVE_MIN_DELAY = 500;
const ACTIVE_MAX_DELAY = 2000;
const INACTIVE_MIN_DELAY = 1000;
const INACTIVE_MAX_DELAY = 1000 * 60 * 5;
const DELAY_EXPONENT = 1.5;
const ATTEMPT_TIMEOUT = 1000;

// Connection-loss detection is the caller's job (SyncClient pings and calls
// `restart`): browsers do not surface protocol-level pings.
export class ClientWebSocketAdapter<
  R extends UnknownRecord = UnknownRecord,
> implements PersistentClientSocket<ClientSentEvent<R>, ServerSentEvent<R>> {
  ws: WebSocket | null = null;
  isDisposed = false;
  private readonly reconnectManager: ReconnectManager<R>;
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
    // Orphan first so its onclose cannot schedule a reconnect.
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
        this.ws.readyState === ReadyState.CLOSED ||
        this.ws.readyState === ReadyState.CLOSING,
      `Tried to set a new websocket when the existing one was ${this.ws?.readyState}`
    );
    let didOpen = false;

    // CLOSING sockets can linger; they are orphaned and their events ignored.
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
        // Corrupt data means we may be out of sync: reconnect re-hydrates.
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

class ReconnectManager<R extends UnknownRecord> {
  intendedDelay = ACTIVE_MIN_DELAY;
  private readonly adapter: ClientWebSocketAdapter<R>;
  private readonly disposables: (() => void)[] = [];
  private readonly getUri: () => Promise<string> | string;
  private isDisposed = false;
  private lastAttemptStart: number | null = null;
  private recheckConnectingTimeout: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private state:
    | "pendingAttempt"
    | "pendingAttemptResult"
    | "delay"
    | "connected" = "pendingAttempt";

  constructor(
    adapter: ClientWebSocketAdapter<R>,
    getUri: () => Promise<string> | string
  ) {
    this.adapter = adapter;
    this.getUri = getUri;
    this.disposables.push(() => {
      this.clearReconnectTimeout();
      this.clearRecheckConnectingTimeout();
    });
    this.subscribeToReconnectHints();
    void this.scheduleAttempt();
  }

  maybeReconnected() {
    this.clearRecheckConnectingTimeout();
    const readyState = this.adapter.ws?.readyState;

    if (readyState === ReadyState.OPEN) {
      return;
    }

    if (readyState === ReadyState.CONNECTING) {
      // A stale attempt may wait on a SYN that never returns: retry once it
      // is old enough.
      const sinceLastStart = Date.now() - (this.lastAttemptStart ?? 0);

      if (sinceLastStart < ATTEMPT_TIMEOUT) {
        this.recheckConnectingTimeout = setTimeout(
          () => this.maybeReconnected(),
          ATTEMPT_TIMEOUT - sinceLastStart
        );
      } else {
        this.adapter.closeSocket();
      }

      return;
    }

    this.intendedDelay = ACTIVE_MIN_DELAY;
    this.disconnected();
  }

  disconnected() {
    if (this.isDisposed) {
      return;
    }

    const readyState = this.adapter.ws?.readyState;

    if (
      readyState === ReadyState.OPEN ||
      readyState === ReadyState.CONNECTING
    ) {
      return;
    }

    this.clearReconnectTimeout();
    let delayLeft: number;

    if (this.state === "connected") {
      this.intendedDelay = getMinDelay();
      delayLeft = this.intendedDelay;
    } else {
      delayLeft =
        this.lastAttemptStart === null
          ? 0
          : this.lastAttemptStart + this.intendedDelay - Date.now();
    }

    if (delayLeft > 0) {
      this.state = "delay";
      this.reconnectTimeout = setTimeout(() => this.disconnected(), delayLeft);
      return;
    }

    this.state = "pendingAttempt";
    this.intendedDelay = Math.min(
      getMaxDelay(),
      Math.max(getMinDelay(), this.intendedDelay) * DELAY_EXPONENT
    );
    void this.scheduleAttempt();
  }

  connected() {
    if (this.adapter.ws?.readyState === ReadyState.OPEN) {
      this.state = "connected";
      this.clearReconnectTimeout();
      this.intendedDelay = ACTIVE_MIN_DELAY;
    }
  }

  close() {
    for (const dispose of this.disposables) {
      dispose();
    }

    this.isDisposed = true;
  }

  private subscribeToReconnectHints() {
    // Server-side and test hosts have no window or document.
    if (typeof window !== "undefined") {
      this.disposables.push(
        listenTo(window, "online", () => this.maybeReconnected()),
        listenTo(window, "offline", () => this.adapter.closeSocket())
      );
    }

    if (typeof document !== "undefined") {
      this.disposables.push(
        listenTo(document, "visibilitychange", () => {
          if (!document.hidden) {
            this.maybeReconnected();
          }
        })
      );
    }

    if (
      typeof navigator !== "undefined" &&
      Object.hasOwn(navigator, "connection")
    ) {
      const connection = (navigator as unknown as { connection: EventTarget })
        .connection;
      this.disposables.push(
        listenTo(connection, "change", () => this.maybeReconnected())
      );
    }
  }

  private async scheduleAttempt() {
    if (this.isDisposed) {
      return;
    }

    let uri: string;

    try {
      uri = await this.getUri();
    } catch (error) {
      if (this.state !== "pendingAttempt" || this.isDisposed) {
        return;
      }

      console.error("Failed to get the websocket URI, retrying", error);
      this.state = "delay";
      this.reconnectTimeout = setTimeout(
        () => this.disconnected(),
        this.intendedDelay
      );
      return;
    }

    if (this.state !== "pendingAttempt" || this.isDisposed) {
      return;
    }

    this.lastAttemptStart = Date.now();
    this.adapter.setNewSocket(new WebSocket(httpToWs(uri)));
    this.state = "pendingAttemptResult";
  }

  private clearReconnectTimeout() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  private clearRecheckConnectingTimeout() {
    if (this.recheckConnectingTimeout) {
      clearTimeout(this.recheckConnectingTimeout);
      this.recheckConnectingTimeout = null;
    }
  }
}

const isHidden = () => typeof document !== "undefined" && document.hidden;
const getMinDelay = () => (isHidden() ? INACTIVE_MIN_DELAY : ACTIVE_MIN_DELAY);
const getMaxDelay = () => (isHidden() ? INACTIVE_MAX_DELAY : ACTIVE_MAX_DELAY);

const listenTo = (target: EventTarget, event: string, handler: () => void) => {
  target.addEventListener(event, handler);
  return () => target.removeEventListener(event, handler);
};

const httpToWs = (url: string) => url.replace(/^http(s)?:/, "ws$1:");

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}
