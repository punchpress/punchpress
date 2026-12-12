import type {
  RecordType,
  SerializedSchema,
  StoreSchema,
  UnknownRecord,
} from "@punchpress/store";
import { interval } from "./interval";
import type { ClientSentEvent } from "./protocol";
import {
  type RoomSession,
  RoomSessionState,
  SESSION_IDLE_TIMEOUT,
} from "./room-session";
import type { SyncLog } from "./socket-room-types";
import { SyncError, SyncErrorCloseEventReason } from "./sync-client-types";
import {
  buildConnectResponse,
  getConnectRejectionReason,
  resolveRoomSchemaTypes,
} from "./sync-room-connect";
import { executeRoomPush } from "./sync-room-push";
import { RoomSessionManager } from "./sync-room-sessions";
import {
  PresenceStore,
  type RoomSocket,
  type ValidateChanges,
} from "./sync-room-types";
import {
  migrateStorage,
  type SyncStorage,
  type SyncStorageTransaction,
} from "./sync-storage";

export { stagedValues } from "./sync-room-staging";
export type {
  MinimalDocStore,
  RoomSnapshot,
  RoomSocket,
  ValidateChanges,
} from "./sync-room-types";
export {
  DATA_MESSAGE_DEBOUNCE_INTERVAL,
  PresenceStore,
} from "./sync-room-types";

export class SyncRoom<R extends UnknownRecord> {
  readonly sessions: Map<string, RoomSession<R>>;
  readonly presenceStore = new PresenceStore<R>();
  readonly presenceType: RecordType<R> | null;
  readonly documentTypes: Set<string>;
  readonly schema: StoreSchema<R>;
  readonly serializedSchema: SerializedSchema;
  readonly internalTxnId = "SyncRoom.txn";
  readonly pruneSessions: RoomSessionManager<R>["pruneSessions"];
  private readonly disposables: (() => void)[] = [];
  private isRoomClosed = false;
  private lastDocumentClock = 0;
  private readonly log?: SyncLog;
  private readonly sessionManager: RoomSessionManager<R>;
  private readonly storage: SyncStorage<R>;
  private readonly validateChanges?: ValidateChanges<R>;

  constructor(opts: {
    clientTimeout?: number;
    log?: SyncLog;
    onSessionRemoved?: (sessionId: string) => void;
    schema: StoreSchema<R>;
    storage: SyncStorage<R>;
    validateChanges?: ValidateChanges<R>;
  }) {
    this.schema = opts.schema;
    this.log = opts.log;
    this.storage = opts.storage;
    this.validateChanges = opts.validateChanges;
    this.serializedSchema = JSON.parse(JSON.stringify(this.schema.serialize()));

    const { documentTypes, presenceType } = resolveRoomSchemaTypes(this.schema);
    this.documentTypes = documentTypes;
    this.presenceType = presenceType;

    const sessionIdleTimeout = opts.clientTimeout ?? SESSION_IDLE_TIMEOUT;
    this.sessionManager = new RoomSessionManager<R>({
      getDocumentClock: () => this.lastDocumentClock,
      log: this.log,
      onSessionRemoved: opts.onSessionRemoved,
      presenceStore: this.presenceStore,
      presenceType: this.presenceType,
      sessionIdleTimeout,
    });
    this.sessions = this.sessionManager.sessions;
    this.pruneSessions = this.sessionManager.pruneSessions;

    const { documentClock } = this.storage.transaction((txn) =>
      migrateStorage(txn, this.schema)
    );
    this.lastDocumentClock = documentClock;

    this.disposables.push(
      this.storage.onChange(({ id }) => {
        if (id !== this.internalTxnId) {
          this.broadcastExternalStorageChanges();
        }
      }),
      () => this.sessionManager.disposeTimers()
    );

    if (Number.isFinite(sessionIdleTimeout) && sessionIdleTimeout > 0) {
      this.disposables.push(
        interval(
          () => this.pruneSessions(),
          Math.min(2000, Math.floor(sessionIdleTimeout / 4))
        )
      );
    }
  }

  close() {
    this.isRoomClosed = true;

    for (const dispose of this.disposables) {
      dispose();
    }

    this.sessionManager.closeAll();
  }

  isClosed() {
    return this.isRoomClosed;
  }

  handleNewSession({
    sessionId,
    socket,
  }: {
    sessionId: string;
    socket: RoomSocket<R>;
  }) {
    this.sessionManager.handleNewSession(sessionId, socket);
  }

  handleMessage(sessionId: string, message: ClientSentEvent<R>) {
    const session = this.sessions.get(sessionId);

    if (!session) {
      this.log?.warn?.("Received message from unknown session");
      return;
    }

    try {
      switch (message.type) {
        case "connect":
          this.handleConnectRequest(session, message);
          return;
        case "push":
          this.handlePushRequest(session, message);
          return;
        case "ping":
          if (session.state === RoomSessionState.Connected) {
            session.lastInteractionTime = Date.now();
          }
          this.sessionManager.sendMessage(session.sessionId, { type: "pong" });
          return;
        default:
          throw new SyncError(
            "unknown message",
            SyncErrorCloseEventReason.INVALID_RECORD
          );
      }
    } catch (error) {
      if (error instanceof SyncError) {
        this.rejectSession(session.sessionId, error.reason);
      } else {
        throw error;
      }
    }
  }

  handlePushRequest(
    session: RoomSession<R> | null,
    message: Extract<ClientSentEvent<R>, { type: "push" }>
  ) {
    if (session && session.state !== RoomSessionState.Connected) {
      return;
    }

    if (session?.state === RoomSessionState.Connected) {
      session.lastInteractionTime = Date.now();
    }

    const { broadcast, documentClock, pushAction } = executeRoomPush({
      broadcastChanges: (txn) => this.broadcastChanges(txn),
      documentTypes: this.documentTypes,
      internalTxnId: this.internalTxnId,
      log: this.log,
      message,
      presenceStore: this.presenceStore,
      presenceType: this.presenceType,
      schema: this.schema,
      session,
      storage: this.storage,
      validateChanges: this.validateChanges,
    });

    this.lastDocumentClock = documentClock;

    if (session) {
      this.sessionManager.sendMessage(session.sessionId, {
        action: pushAction,
        clientClock: message.clientClock,
        serverClock: documentClock,
        type: "push_result",
      });
    }

    if (broadcast) {
      this.sessionManager.broadcastPatch(
        broadcast.diff,
        broadcast.networkDiff,
        session?.sessionId
      );
    }
  }

  handleClose(sessionId: string) {
    this.sessionManager.cancelSession(sessionId);
  }

  rejectSession(sessionId: string, fatalReason?: string) {
    if (this.sessions.has(sessionId)) {
      this.sessionManager.removeSession(sessionId, fatalReason);
    }
  }

  flushDataMessages(sessionId: string) {
    this.sessionManager.flushDataMessages(sessionId);
  }

  private handleConnectRequest(
    session: RoomSession<R>,
    message: Extract<ClientSentEvent<R>, { type: "connect" }>
  ) {
    const rejectionReason = getConnectRejectionReason(
      message,
      this.serializedSchema,
      this.schema
    );

    if (rejectionReason) {
      this.rejectSession(session.sessionId, rejectionReason);
      return;
    }

    const { documentClock, result } = this.storage.transaction((txn) => {
      this.broadcastChanges(txn);
      return buildConnectResponse(
        txn,
        session,
        message,
        this.presenceStore,
        this.schema
      );
    });

    this.lastDocumentClock = documentClock;
    this.sessionManager.markConnected(session);
    this.sessionManager.sendMessage(session.sessionId, result);
  }

  private broadcastExternalStorageChanges() {
    this.storage.transaction((txn) => {
      this.broadcastChanges(txn);
      this.lastDocumentClock = txn.getClock();
    });
  }

  private broadcastChanges(txn: SyncStorageTransaction<R>) {
    const changes = txn.getChangesSince(this.lastDocumentClock);

    if (!changes) {
      return;
    }

    this.lastDocumentClock = txn.getClock();

    if (changes.wipeAll) {
      this.sessionManager.forceAllReconnect();
      return;
    }

    this.sessionManager.broadcastPatch(changes.diff);
  }
}
