// Mirrors tldraw `sync-core/src/lib/TLSyncClient.ts`.
import {
  createEmptyRecordsDiff,
  areRecordsEqual as isEqual,
  type RecordsDiff,
  reverseRecordsDiff,
  type Store,
  squashRecordDiffsMutable,
  type UnknownRecord,
} from "@punchpress/store";
import {
  applyObjectDiff,
  diffRecord,
  getNetworkDiff,
  type NetworkDiff,
  type ObjectDiff,
  RecordOpType,
} from "./diff";
import { interval } from "./interval";
import {
  type ClientSentEvent,
  type PushRequest,
  type ServerSentDataEvent,
  type ServerSentEvent,
  SYNC_PROTOCOL_VERSION,
} from "./protocol";
import { FpsScheduler, type Throttled } from "./throttle";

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

export type PresenceMode = "solo" | "full";

// Punch Press has no signals: presence and mode are a getter plus a change
// subscription.
export interface Observable<T> {
  get(): T;
  subscribe(cb: () => void): () => void;
}

export interface SyncClientConfig<R extends UnknownRecord> {
  // Fixed send rate; omitted means 30 fps, 1 fps in solo mode. In-memory
  // peers pass a high rate to send right away.
  fps?: number;
  // While true, buffered document patches wait (presence still applies): an
  // open gesture would otherwise write stale nodes back over a peer's edit.
  isBusy?: () => boolean;
  onAfterConnect?: (client: SyncClient<R>) => void;
  onLoad: (client: SyncClient<R>) => void;
  onSyncError: (reason: string) => void;
  presence?: Observable<R | null>;
  presenceMode?: Observable<PresenceMode>;
  socket: PersistentClientSocket<ClientSentEvent<R>, ServerSentEvent<R>>;
  store: Store<R>;
}

const SOLO_MODE_FPS = 1;
const COLLABORATIVE_MODE_FPS = 30;
const PING_INTERVAL = 5000;
const MAX_TIME_TO_WAIT_FOR_SERVER_INTERACTION = PING_INTERVAL * 2;
const PONG_TIMEOUT = PING_INTERVAL * 2;
const BUSY_RECHECK_INTERVAL = 50;

type ConnectEvent<R extends UnknownRecord> = Extract<
  ServerSentEvent<R>,
  { type: "connect" }
>;

export class SyncClient<R extends UnknownRecord> {
  readonly socket: PersistentClientSocket<
    ClientSentEvent<R>,
    ServerSentEvent<R>
  >;
  readonly store: Store<R>;
  // True once the socket is open and the room answered `connect`.
  isConnectedToRoom = false;
  latestConnectRequestId: string | null = null;
  private busyTimer: ReturnType<typeof setTimeout> | null = null;
  private clientClock = 0;
  private readonly config: SyncClientConfig<R>;
  private readonly disposables: (() => void)[] = [];
  private firstUnansweredPingAt: number | null = null;
  private flushWaiters: {
    clientClock: number;
    reject: (error: Error) => void;
    resolve: () => void;
  }[] = [];
  private readonly fpsScheduler: FpsScheduler;
  private heldConnect: ConnectEvent<R> | null = null;
  private incomingDiffBuffer: ServerSentDataEvent<R>[] = [];
  private lastPushedPresenceState: R | null = null;
  private lastServerClock = -1;
  private lastServerInteractionTimestamp = Date.now();
  private pendingPushRequests: PushRequest<R>[] = [];
  private readonly presenceType: string | null;
  private readonly scheduleRebase: Throttled;
  private readonly sendUnsentChanges: Throttled;
  private speculativeChanges: RecordsDiff<R> = createEmptyRecordsDiff();
  private unsentChanges: {
    nextDiff?: RecordsDiff<R>;
    nextPresence?: R | null;
  } = {};

  constructor(config: SyncClientConfig<R>) {
    this.config = config;
    this.store = config.store;
    this.socket = config.socket;
    this.presenceType =
      Object.values(this.store.schema.types).find(
        (type) => type.scope === "presence"
      )?.typeName ?? null;
    this.fpsScheduler = new FpsScheduler(this.getSyncFps());
    this.sendUnsentChanges = this.fpsScheduler.fpsThrottle(() =>
      this.sendUnsentChangesNow()
    );
    this.scheduleRebase = this.fpsScheduler.fpsThrottle(() => this.rebase());

    let didLoad = false;

    this.disposables.push(
      this.store.listen(
        ({ changes }) => {
          this.push(changes);

          if (this.incomingDiffBuffer.length > 0 || this.heldConnect) {
            this.wakeFromBusy();
          }
        },
        { scope: "document", source: "user" }
      ),
      this.socket.onReceiveMessage((msg) => {
        this.handleServerEvent(msg);

        if (!didLoad) {
          didLoad = true;
          config.onLoad(this);
        }
      }),
      this.socket.onStatusChange((event) => {
        if (event.status === "online") {
          this.sendConnectMessage();
          return;
        }

        this.resetConnection();

        if (event.status === "error") {
          didLoad = true;
          config.onSyncError(event.reason);
          this.close();
        }
      }),
      interval(() => this.ping(), PING_INTERVAL),
      interval(() => this.checkHealth(), PING_INTERVAL * 2)
    );

    if (config.presence) {
      const presence = config.presence;
      const onPresence = () => {
        this.fpsScheduler.updateTargetFps(this.getSyncFps());

        if (config.presenceMode?.get() !== "solo") {
          this.pushPresence(presence.get());
        }
      };
      this.disposables.push(presence.subscribe(onPresence));

      if (config.presenceMode) {
        this.disposables.push(config.presenceMode.subscribe(onPresence));
      }
    }

    if (this.socket.connectionStatus === "online") {
      this.sendConnectMessage();
    }
  }

  // Sends unsent changes now; resolves once the room answered every push
  // sent so far.
  flush(): Promise<void> {
    this.sendUnsentChanges.cancel();
    this.sendUnsentChangesNow();
    const last = this.pendingPushRequests.at(-1);

    if (!last) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      this.flushWaiters.push({
        clientClock: last.clientClock,
        reject,
        resolve,
      });
    });
  }

  close() {
    for (const dispose of this.disposables) {
      dispose();
    }

    this.disposables.length = 0;
    this.sendUnsentChanges.cancel();
    this.scheduleRebase.cancel();
    this.clearBusyTimer();
    this.rejectFlushWaiters("Sync client closed");
  }

  private sendConnectMessage() {
    if (this.isConnectedToRoom) {
      console.error("sendConnectMessage called while already connected");
      return;
    }

    this.latestConnectRequestId = crypto.randomUUID();
    this.socket.sendMessage({
      connectRequestId: this.latestConnectRequestId,
      lastServerClock: this.lastServerClock,
      protocolVersion: SYNC_PROTOCOL_VERSION,
      schema: this.store.schema.serialize(),
      type: "connect",
    });
  }

  private resetConnection(hard = false) {
    if (hard) {
      this.lastServerClock = 0;
    }

    const presenceIds = Object.keys(this.store.serialize("presence"));

    if (presenceIds.length > 0) {
      this.store.mergeRemoteChanges(() => this.store.remove(presenceIds));
    }

    this.lastPushedPresenceState = null;
    this.isConnectedToRoom = false;
    this.heldConnect = null;
    this.firstUnansweredPingAt = null;
    this.pendingPushRequests = [];
    this.incomingDiffBuffer = [];
    this.unsentChanges = {};
    this.rejectFlushWaiters("Sync connection reset");

    if (this.socket.connectionStatus === "online") {
      this.socket.restart();
    }
  }

  private didReconnect(event: ConnectEvent<R>) {
    if (event.connectRequestId !== this.latestConnectRequestId) {
      return;
    }

    // Decision 3: hydration rewrites the document, so it waits for the
    // gesture like any patch; patches that follow it buffer meanwhile.
    if (this.config.isBusy?.()) {
      this.heldConnect = event;
      this.scheduleBusyRecheck();
      return;
    }

    this.heldConnect = null;
    this.latestConnectRequestId = null;

    if (this.isConnectedToRoom) {
      console.error("didReconnect called while already connected");
      this.resetConnection(true);
      return;
    }

    if (this.pendingPushRequests.length > 0) {
      console.error("pendingPushRequests should be empty when we reconnect");
      this.resetConnection(true);
      return;
    }

    const stashedChanges = this.speculativeChanges;
    this.speculativeChanges = createEmptyRecordsDiff();

    this.store.mergeRemoteChanges(() => {
      const wipeDiff: NetworkDiff<R> = {};
      const wipeAll = event.hydrationType === "wipe_all";

      if (!wipeAll) {
        this.store.applyDiff(reverseRecordsDiff(stashedChanges), {
          runCallbacks: false,
          strict: false,
        });
      }

      for (const [id, record] of Object.entries(this.store.serialize("all"))) {
        const scope = this.store.schema.getType(record.typeName)?.scope;

        if (
          (wipeAll && scope === "document") ||
          record.typeName === this.presenceType
        ) {
          wipeDiff[id] = [RecordOpType.Remove];
        }
      }

      this.applyNetworkDiff(
        { ...wipeDiff, ...event.diff },
        { runCallbacks: true }
      );
      this.isConnectedToRoom = true;

      const networkDiff = getNetworkDiff(stashedChanges);

      if (!networkDiff) {
        return;
      }

      const speculativeChanges = this.store.filterChangesByScope(
        this.store.extractingChanges(() => {
          this.applyNetworkDiff(networkDiff, {
            runCallbacks: true,
            strict: false,
          });
        }),
        "document"
      );
      this.push(speculativeChanges);
    });

    this.config.onAfterConnect?.(this);
    this.lastServerClock = event.serverClock;

    const presence = this.config.presence?.get();

    if (presence) {
      this.pushPresence(presence);
    }

    if (this.incomingDiffBuffer.length > 0) {
      this.scheduleRebase();
    }
  }

  private handleServerEvent(event: ServerSentEvent<R>) {
    this.lastServerInteractionTimestamp = Date.now();

    switch (event.type) {
      case "connect":
        this.didReconnect(event);
        break;
      case "patch":
      case "push_result":
        this.bufferDataEvents([event]);
        break;
      case "data":
        this.bufferDataEvents(event.data);
        break;
      default:
        // `pong` only refreshes the interaction timestamp; tldraw's
        // `custom` messages are dropped.
        break;
    }
  }

  private bufferDataEvents(events: ServerSentDataEvent<R>[]) {
    if (!(this.isConnectedToRoom || this.heldConnect)) {
      return;
    }

    this.incomingDiffBuffer.push(...events);

    if (this.isConnectedToRoom) {
      this.scheduleRebase();
    }
  }

  private pushPresence(nextPresence: R | null) {
    if (!this.isConnectedToRoom) {
      return;
    }

    this.unsentChanges.nextPresence = nextPresence;
    this.sendUnsentChanges();
  }

  private push(change: RecordsDiff<R>) {
    squashRecordDiffsMutable(this.speculativeChanges, [change]);

    if (!this.isConnectedToRoom) {
      return;
    }

    this.unsentChanges.nextDiff ??= createEmptyRecordsDiff();
    squashRecordDiffsMutable(this.unsentChanges.nextDiff, [change]);
    this.sendUnsentChanges();
  }

  private sendUnsentChangesNow() {
    if (!this.isConnectedToRoom) {
      return;
    }

    const { nextDiff, nextPresence } = this.unsentChanges;
    const diff = nextDiff ? (getNetworkDiff(nextDiff) ?? undefined) : undefined;
    const presence = nextPresence
      ? getPresenceOp(this.lastPushedPresenceState, nextPresence)
      : undefined;

    if (!(diff || presence)) {
      return;
    }

    const pushRequest: PushRequest<R> = {
      clientClock: this.clientClock,
      diff,
      presence,
      type: "push",
    };
    this.socket.sendMessage(pushRequest);

    if (nextPresence) {
      this.lastPushedPresenceState = nextPresence;
    }

    this.clientClock++;
    this.pendingPushRequests.push(pushRequest);
    this.unsentChanges = {};
  }

  private getSyncFps() {
    return (
      this.config.fps ??
      (this.config.presenceMode?.get() === "solo"
        ? SOLO_MODE_FPS
        : COLLABORATIVE_MODE_FPS)
    );
  }

  private applyNetworkDiff(
    diff: NetworkDiff<R>,
    { runCallbacks, strict = true }: { runCallbacks: boolean; strict?: boolean }
  ) {
    const changes = createEmptyRecordsDiff<R>();
    let hasChanges = false;

    for (const [id, op] of Object.entries(diff)) {
      if (op[0] === RecordOpType.Put) {
        const existing = this.store.get(id);
        hasChanges = true;

        if (existing && !isEqual(existing, op[1])) {
          changes.updated[id] = [existing, op[1]];
        } else {
          changes.added[id] = op[1];
        }
      } else if (op[0] === RecordOpType.Patch) {
        const record = this.store.get(id);

        if (record) {
          hasChanges = true;
          changes.updated[id] = [record, applyObjectDiff(record, op[1])];
        }
      } else if (this.store.has(id)) {
        hasChanges = true;
        changes.removed[id] = this.store.get(id) as R;
      }
    }

    if (hasChanges) {
      this.store.applyDiff(changes, { runCallbacks, strict });
    }
  }

  private rebase() {
    if (this.heldConnect) {
      this.didReconnect(this.heldConnect);
    }

    if (this.incomingDiffBuffer.length === 0 || !this.isConnectedToRoom) {
      return;
    }

    if (this.config.isBusy?.()) {
      this.applyBufferedPresence();
      this.scheduleBusyRecheck();
      return;
    }

    const diffs = this.incomingDiffBuffer;
    this.incomingDiffBuffer = [];

    try {
      this.store.mergeRemoteChanges(() => {
        this.store.applyDiff(reverseRecordsDiff(this.speculativeChanges), {
          runCallbacks: false,
          strict: false,
        });

        for (const diff of diffs) {
          if (diff.type === "patch") {
            this.applyNetworkDiff(diff.diff, { runCallbacks: true });
            continue;
          }

          const request = this.pendingPushRequests[0];

          if (!request) {
            throw new Error(
              "Received push_result but there are no pending push requests"
            );
          }

          if (request.clientClock !== diff.clientClock) {
            throw new Error(
              "Received push_result for a push request that is not at the front of the queue"
            );
          }

          this.pendingPushRequests.shift();

          if (diff.action === "commit") {
            if (request.diff) {
              this.applyNetworkDiff(request.diff, { runCallbacks: true });
            }
          } else if (diff.action !== "discard") {
            this.applyNetworkDiff(diff.action.rebaseWithDiff, {
              runCallbacks: true,
            });
          }
        }

        // Own pending and unsent changes re-apply with the local (envelope)
        // validation they were written under.
        try {
          this.speculativeChanges = this.store.extractingChanges(() => {
            for (const request of this.pendingPushRequests) {
              if (request.diff) {
                this.applyNetworkDiff(request.diff, {
                  runCallbacks: true,
                  strict: false,
                });
              }
            }

            const unsent = this.unsentChanges.nextDiff
              ? getNetworkDiff(this.unsentChanges.nextDiff)
              : null;

            if (unsent) {
              this.applyNetworkDiff(unsent, {
                runCallbacks: true,
                strict: false,
              });
            }
          });
        } catch (error) {
          console.error(error);
          this.speculativeChanges = createEmptyRecordsDiff();
          this.resetConnection();
        }
      });
      this.lastServerClock = diffs.at(-1)?.serverClock ?? this.lastServerClock;
      this.resolveFlushWaiters();
    } catch (error) {
      console.error(error);
      this.resetConnection();
    }
  }

  // Presence ops apply while document patches wait, and leave the buffer:
  // array Append ops are not idempotent.
  private applyBufferedPresence() {
    const presenceDiff: NetworkDiff<R> = {};

    for (const event of this.incomingDiffBuffer) {
      if (event.type !== "patch") {
        continue;
      }

      for (const [id, op] of Object.entries(event.diff)) {
        if (this.isPresenceOp(id, op)) {
          presenceDiff[id] = op;
          delete event.diff[id];
        }
      }
    }

    if (Object.keys(presenceDiff).length > 0) {
      this.store.mergeRemoteChanges(() =>
        this.applyNetworkDiff(presenceDiff, { runCallbacks: true })
      );
    }
  }

  private isPresenceOp(id: string, op: NetworkDiff<R>[string]) {
    const typeName =
      op[0] === RecordOpType.Put
        ? op[1].typeName
        : this.store.get(id)?.typeName;
    return typeName !== undefined && typeName === this.presenceType;
  }

  private scheduleBusyRecheck() {
    this.busyTimer ??= setTimeout(() => {
      this.busyTimer = null;
      this.scheduleRebase();
    }, BUSY_RECHECK_INTERVAL);
  }

  private wakeFromBusy() {
    this.clearBusyTimer();
    this.scheduleRebase();
  }

  private clearBusyTimer() {
    if (this.busyTimer) {
      clearTimeout(this.busyTimer);
      this.busyTimer = null;
    }
  }

  private resolveFlushWaiters() {
    const oldestPending =
      this.pendingPushRequests[0]?.clientClock ?? Number.POSITIVE_INFINITY;
    const waiters = this.flushWaiters;
    this.flushWaiters = [];

    for (const waiter of waiters) {
      if (waiter.clientClock < oldestPending) {
        waiter.resolve();
      } else {
        this.flushWaiters.push(waiter);
      }
    }
  }

  private rejectFlushWaiters(message: string) {
    const waiters = this.flushWaiters;
    this.flushWaiters = [];

    for (const waiter of waiters) {
      waiter.reject(new Error(message));
    }
  }

  private ping() {
    if (!this.isConnectedToRoom) {
      return;
    }

    try {
      // Only an answered ping advances the marker: a half-open socket must
      // not keep refreshing its own alibi.
      if (
        this.firstUnansweredPingAt === null ||
        this.lastServerInteractionTimestamp >= this.firstUnansweredPingAt
      ) {
        this.firstUnansweredPingAt = Date.now();
      }

      this.socket.sendMessage({ type: "ping" });
    } catch (error) {
      console.warn("ping failed, resetting", error);
      this.resetConnection();
    }
  }

  private checkHealth() {
    if (!this.isConnectedToRoom) {
      return;
    }

    if (
      Date.now() - this.lastServerInteractionTimestamp <
      MAX_TIME_TO_WAIT_FOR_SERVER_INTERACTION
    ) {
      return;
    }

    // Silence alone is not a dead socket; only an overdue ping is.
    const firstUnansweredPingAt = this.firstUnansweredPingAt;

    if (
      firstUnansweredPingAt !== null &&
      this.lastServerInteractionTimestamp < firstUnansweredPingAt &&
      Date.now() - firstUnansweredPingAt >= PONG_TIMEOUT
    ) {
      console.warn(
        "Haven't heard from the server in a while, resetting connection..."
      );
      this.resetConnection();
    }
  }
}

const getPresenceOp = <R extends UnknownRecord>(
  lastPushed: R | null,
  next: R | null
):
  | [typeof RecordOpType.Patch, ObjectDiff]
  | [typeof RecordOpType.Put, R]
  | undefined => {
  if (!lastPushed && next) {
    return [RecordOpType.Put, next];
  }

  if (lastPushed && next) {
    const diff = diffRecord(lastPushed, next);
    return diff ? [RecordOpType.Patch, diff] : undefined;
  }

  return;
};
