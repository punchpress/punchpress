export const WebSocketReadyState = {
  CLOSED: 3,
  CLOSING: 2,
  CONNECTING: 0,
  OPEN: 1,
} as const;

const ACTIVE_MIN_DELAY = 500;
const ACTIVE_MAX_DELAY = 2000;
const INACTIVE_MIN_DELAY = 1000;
const INACTIVE_MAX_DELAY = 1000 * 60 * 5;
const DELAY_EXPONENT = 1.5;
const ATTEMPT_TIMEOUT = 1000;

export interface ReconnectAdapter {
  closeSocket(): void;
  setNewSocket(ws: WebSocket): void;
  ws: WebSocket | null;
}

export class ReconnectManager {
  intendedDelay = ACTIVE_MIN_DELAY;
  private readonly adapter: ReconnectAdapter;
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
    adapter: ReconnectAdapter,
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

    if (readyState === WebSocketReadyState.OPEN) {
      return;
    }

    if (readyState === WebSocketReadyState.CONNECTING) {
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
      readyState === WebSocketReadyState.OPEN ||
      readyState === WebSocketReadyState.CONNECTING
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
    if (this.adapter.ws?.readyState === WebSocketReadyState.OPEN) {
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
