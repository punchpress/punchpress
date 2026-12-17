import type { RecordsDiff, Store, UnknownRecord } from "@punchpress/store";
import {
  type ClientSentEvent,
  type ServerSentDataEvent,
  type ServerSentEvent,
  SYNC_PROTOCOL_VERSION,
} from "./protocol";
import {
  applyBufferedPresenceToStore,
  clearPresenceFromStore,
  findPresenceTypeName,
} from "./sync-client-diff";
import {
  ConnectionHealthMonitor,
  IncomingEventBuffer,
  subscribeSyncClientEvents,
} from "./sync-client-health";
import { SyncPushQueue } from "./sync-client-push-queue";
import {
  hydrateStoreOnReconnect,
  rebaseStoreWithEvents,
} from "./sync-client-rebase";
import type {
  ConnectEvent,
  PersistentClientSocket,
  SyncClientConfig,
} from "./sync-client-types";
import { FpsScheduler, type Throttled } from "./throttle";

export type {
  Observable,
  PersistentClientSocket,
  PersistentClientSocketStatus,
  SocketStatusChangeEvent,
  SocketStatusListener,
  SubscribingFn,
  SyncClientConfig,
} from "./sync-client-types";
export {
  SyncError,
  SyncErrorCloseEventCode,
  SyncErrorCloseEventReason,
} from "./sync-client-types";

const DEFAULT_FPS = 30;

export class SyncClient<R extends UnknownRecord> {
  readonly socket: PersistentClientSocket<
    ClientSentEvent<R>,
    ServerSentEvent<R>
  >;
  readonly store: Store<R>;
  isConnectedToRoom = false;
  latestConnectRequestId: string | null = null;
  private readonly config: SyncClientConfig<R>;
  private readonly disposables: (() => void)[] = [];
  private readonly fpsScheduler: FpsScheduler;
  private readonly health = new ConnectionHealthMonitor();
  private readonly incoming = new IncomingEventBuffer<R>();
  private lastServerClock = -1;
  private readonly presenceType: string | null;
  private readonly pushQueue = new SyncPushQueue<R>();
  private readonly scheduleRebase: Throttled;
  private readonly sendUnsentChanges: Throttled;

  constructor(config: SyncClientConfig<R>) {
    this.config = config;
    this.store = config.store;
    this.socket = config.socket;
    this.presenceType = findPresenceTypeName(this.store);
    this.fpsScheduler = new FpsScheduler(config.fps ?? DEFAULT_FPS);
    this.sendUnsentChanges = this.fpsScheduler.fpsThrottle(() =>
      this.pushQueue.sendNow(this.isConnectedToRoom, (req) =>
        this.socket.sendMessage(req)
      )
    );
    this.scheduleRebase = this.fpsScheduler.fpsThrottle(() => this.rebase());

    this.disposables.push(
      ...subscribeSyncClientEvents({
        health: this.health,
        isConnected: () => this.isConnectedToRoom,
        onClose: () => this.close(),
        onConnect: () => this.sendConnectMessage(),
        onLoad: () => config.onLoad(this),
        onLocalChange: (changes) => {
          this.push(changes);
          if (this.incoming.hasPending) {
            this.incoming.clearTimer();
            this.scheduleRebase();
          }
        },
        onMessage: (msg) => this.handleServerEvent(msg),
        onPresenceChange: (value) => this.pushPresence(value),
        onReset: () => this.resetConnection(),
        onSyncError: (reason) => config.onSyncError(reason),
        presence: config.presence,
        socket: this.socket,
        store: this.store,
      })
    );

    if (this.socket.connectionStatus === "online") {
      this.sendConnectMessage();
    }
  }

  flush(): Promise<void> {
    this.sendUnsentChanges.cancel();
    this.pushQueue.sendNow(this.isConnectedToRoom, (req) =>
      this.socket.sendMessage(req)
    );
    return this.pushQueue.waitForPendingFlush();
  }

  close() {
    for (const dispose of this.disposables) {
      dispose();
    }

    this.disposables.length = 0;
    this.sendUnsentChanges.cancel();
    this.scheduleRebase.cancel();
    this.incoming.clearTimer();
    this.pushQueue.rejectFlushed("Sync client closed");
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
      this.lastServerClock = -1;
    }

    clearPresenceFromStore(this.store);

    this.isConnectedToRoom = false;
    this.health.reset();
    this.incoming.reset();
    this.pushQueue.resetForDisconnect();

    if (this.socket.connectionStatus === "online") {
      this.socket.restart();
    }
  }

  private didReconnect(event: ConnectEvent<R>) {
    if (event.connectRequestId !== this.latestConnectRequestId) {
      return;
    }

    if (this.config.isBusy?.()) {
      this.incoming.heldConnect = event;
      this.incoming.scheduleRecheck(() => this.scheduleRebase());
      return;
    }

    this.incoming.heldConnect = null;
    this.latestConnectRequestId = null;

    if (this.isConnectedToRoom) {
      console.error("didReconnect called while already connected");
      this.resetConnection(true);
      return;
    }

    if (this.pushQueue.pendingPushRequests.length > 0) {
      console.error("pendingPushRequests should be empty when we reconnect");
      this.resetConnection(true);
      return;
    }

    hydrateStoreOnReconnect({
      event,
      onConnected: () => {
        this.isConnectedToRoom = true;
      },
      onRemoteUpdate: this.config.onRemoteUpdate,
      onSpeculativeChanges: (changes) => this.push(changes),
      presenceType: this.presenceType,
      stashedChanges: this.pushQueue.takeSpeculativeChanges(),
      store: this.store,
    });

    this.config.onAfterConnect?.(this);
    this.lastServerClock = event.serverClock;

    const presence = this.config.presence?.get();

    if (presence) {
      this.pushPresence(presence);
    }

    if (this.incoming.events.length > 0) {
      this.scheduleRebase();
    }
  }

  private handleServerEvent(event: ServerSentEvent<R>) {
    this.health.recordInteraction();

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
      case "pong":
        break;
    }
  }

  private bufferDataEvents(events: ServerSentDataEvent<R>[]) {
    if (!(this.isConnectedToRoom || this.incoming.heldConnect)) {
      return;
    }

    this.incoming.push(events);

    if (this.isConnectedToRoom) {
      this.scheduleRebase();
    }
  }

  private pushPresence(nextPresence: R | null) {
    if (this.pushQueue.recordPresence(nextPresence, this.isConnectedToRoom)) {
      this.sendUnsentChanges();
    }
  }

  private push(change: RecordsDiff<R>) {
    if (this.pushQueue.recordLocalChange(change, this.isConnectedToRoom)) {
      this.sendUnsentChanges();
    }
  }

  private rebase() {
    if (this.incoming.heldConnect) {
      this.didReconnect(this.incoming.heldConnect);
    }

    if (this.incoming.events.length === 0 || !this.isConnectedToRoom) {
      return;
    }

    if (this.config.isBusy?.()) {
      applyBufferedPresenceToStore(
        this.store,
        this.incoming.events,
        this.presenceType
      );
      this.incoming.scheduleRecheck(() => this.scheduleRebase());
      return;
    }

    const diffs = this.incoming.drain();

    try {
      this.pushQueue.speculativeChanges = rebaseStoreWithEvents({
        diffs,
        onRemoteUpdate: this.config.onRemoteUpdate,
        pendingPushRequests: this.pushQueue.pendingPushRequests,
        speculativeChanges: this.pushQueue.speculativeChanges,
        store: this.store,
        unsentDiff: this.pushQueue.unsentDiff,
      });
      this.lastServerClock = diffs.at(-1)?.serverClock ?? this.lastServerClock;
      this.pushQueue.resolveFlushed();
    } catch (error) {
      console.error(error);
      this.pushQueue.clearSpeculativeChanges();
      this.resetConnection(true);
    }
  }
}
