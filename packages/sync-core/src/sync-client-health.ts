import type { RecordsDiff, Store, UnknownRecord } from "@punchpress/store";
import { interval } from "./interval";
import type {
  ClientSentEvent,
  ServerSentDataEvent,
  ServerSentEvent,
} from "./protocol";
import type {
  ConnectEvent,
  Observable,
  PersistentClientSocket,
  SocketStatusChangeEvent,
} from "./sync-client-types";

export const PING_INTERVAL = 5000;
const MAX_TIME_TO_WAIT_FOR_SERVER_INTERACTION = PING_INTERVAL * 2;
const PONG_TIMEOUT = PING_INTERVAL * 2;
const BUSY_RECHECK_INTERVAL = 50;

export const subscribeSyncClientEvents = <R extends UnknownRecord>({
  health,
  isConnected,
  onClose,
  onConnect,
  onLoad,
  onLocalChange,
  onMessage,
  onPresenceChange,
  onReset,
  onSyncError,
  presence,
  socket,
  store,
}: {
  health: ConnectionHealthMonitor;
  isConnected: () => boolean;
  onClose: () => void;
  onConnect: () => void;
  onLoad: () => void;
  onLocalChange: (changes: RecordsDiff<R>) => void;
  onMessage: (msg: ServerSentEvent<R>) => void;
  onPresenceChange: (value: R | null) => void;
  onReset: () => void;
  onSyncError: (reason: string) => void;
  presence?: Observable<R | null>;
  socket: PersistentClientSocket<ClientSentEvent<R>, ServerSentEvent<R>>;
  store: Store<R>;
}): (() => void)[] => {
  let didLoad = false;
  const disposables: (() => void)[] = [
    store.listen(({ changes }) => onLocalChange(changes), {
      scope: "document",
      source: "user",
    }),
    socket.onReceiveMessage((msg) => {
      onMessage(msg);
      if (!didLoad) {
        didLoad = true;
        onLoad();
      }
    }),
    socket.onStatusChange((event: SocketStatusChangeEvent) => {
      if (event.status === "online") {
        onConnect();
        return;
      }

      onReset();

      if (event.status === "error") {
        didLoad = true;
        onSyncError(event.reason);
        onClose();
      }
    }),
    interval(() => {
      if (isConnected()) {
        health.ping(() => socket.sendMessage({ type: "ping" }), onReset);
      }
    }, PING_INTERVAL),
    interval(() => {
      if (isConnected()) {
        health.checkHealth(onReset);
      }
    }, PING_INTERVAL * 2),
  ];

  if (presence) {
    disposables.push(
      presence.subscribe(() => onPresenceChange(presence.get()))
    );
  }

  return disposables;
};

export class ConnectionHealthMonitor {
  private firstUnansweredPingAt: number | null = null;
  private lastServerInteractionTimestamp = Date.now();

  recordInteraction() {
    this.lastServerInteractionTimestamp = Date.now();
  }

  reset() {
    this.firstUnansweredPingAt = null;
  }

  ping(sendPing: () => void, onFailure: () => void) {
    try {
      // WARNING: Browsers hide protocol pings, so we send our own. Restart the clock only after a reply, or a dead socket looks alive forever (2026-12).
      if (
        this.firstUnansweredPingAt === null ||
        this.lastServerInteractionTimestamp >= this.firstUnansweredPingAt
      ) {
        this.firstUnansweredPingAt = Date.now();
      }

      sendPing();
    } catch (error) {
      console.warn("ping failed, resetting", error);
      onFailure();
    }
  }

  checkHealth(onUnhealthy: () => void) {
    if (
      Date.now() - this.lastServerInteractionTimestamp <
      MAX_TIME_TO_WAIT_FOR_SERVER_INTERACTION
    ) {
      return;
    }

    const firstUnansweredPingAt = this.firstUnansweredPingAt;

    if (
      firstUnansweredPingAt !== null &&
      this.lastServerInteractionTimestamp < firstUnansweredPingAt &&
      Date.now() - firstUnansweredPingAt >= PONG_TIMEOUT
    ) {
      console.warn(
        "Haven't heard from the server in a while, resetting connection..."
      );
      onUnhealthy();
    }
  }
}

export class IncomingEventBuffer<R extends UnknownRecord> {
  heldConnect: ConnectEvent<R> | null = null;
  events: ServerSentDataEvent<R>[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  get hasPending() {
    return this.events.length > 0 || this.heldConnect !== null;
  }

  push(events: ServerSentDataEvent<R>[]) {
    this.events.push(...events);
  }

  drain(): ServerSentDataEvent<R>[] {
    const drained = this.events;
    this.events = [];
    return drained;
  }

  scheduleRecheck(onRecheck: () => void) {
    this.timer ??= setTimeout(() => {
      this.timer = null;
      onRecheck();
    }, BUSY_RECHECK_INTERVAL);
  }

  clearTimer() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  reset() {
    this.heldConnect = null;
    this.events = [];
  }
}
