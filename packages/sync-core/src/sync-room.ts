// Mirrors tldraw `sync-core/src/lib/TLSyncRoom.ts`.
import {
  areRecordsEqual as isEqual,
  type RecordType,
  type SerializedSchema,
  type StoreSchema,
  type UnknownRecord,
} from "@punchpress/store";
import {
  type NetworkDiff,
  type ObjectDiff,
  type RecordOp,
  RecordOpType,
  ValueOpType,
} from "./diff";
import { interval } from "./interval";
import {
  type ClientSentEvent,
  type ServerSentDataEvent,
  type ServerSentEvent,
  SYNC_PROTOCOL_VERSION,
} from "./protocol";
import {
  applyAndDiffRecord,
  diffAndValidateRecord,
  validateRecord,
} from "./record-diff";
import {
  type RoomSession,
  RoomSessionState,
  SESSION_IDLE_TIMEOUT,
  SESSION_REMOVAL_WAIT_TIME,
  SESSION_START_WAIT_TIME,
} from "./room-session";
import type { SyncLog } from "./socket-room";
import {
  SyncError,
  SyncErrorCloseEventCode,
  SyncErrorCloseEventReason,
} from "./sync-client";
import {
  migrateStorage,
  type SyncForwardDiff,
  type SyncStorage,
  type SyncStorageTransaction,
  toNetworkDiff,
} from "./sync-storage";
import { throttle } from "./throttle";

export interface RoomSocket<R extends UnknownRecord> {
  close(code?: number, reason?: string): void;
  readonly isOpen: boolean;
  sendMessage(msg: ServerSentEvent<R>): void;
}

export interface RoomSnapshot {
  clock?: number;
  documentClock?: number;
  documents: Array<{ lastChangedClock: number; state: UnknownRecord }>;
  schema?: SerializedSchema;
  tombstoneHistoryStartsAtClock?: number;
  tombstones?: Record<string, number>;
}

// Cross-record invariants (parent exists, no cycles). Throwing discards the
// whole push; the client rebases back to the room's state.
// `get` and `values` see the room as it would be after the changes.
export type ValidateChanges<R extends UnknownRecord> = (
  get: (id: string) => R | undefined,
  changedIds: string[],
  values: () => Iterable<R>
) => void;

export const DATA_MESSAGE_DEBOUNCE_INTERVAL = 1000 / 60;

// WebSocket close frames cap the reason at 123 UTF-8 bytes.
const MAX_CLOSE_REASON_BYTES = 123;

type StagedChange<R extends UnknownRecord> =
  | { id: string; next: R; prev: null; type: "create" }
  | { diff: ObjectDiff; id: string; next: R; prev: R; type: "update" }
  | { id: string; next: null; prev: R; type: "delete" };

interface ActualChanges<R extends UnknownRecord> {
  diffs: { diff: SyncForwardDiff<R>; networkDiff: NetworkDiff<R> } | null;
}

export class SyncRoom<R extends UnknownRecord> {
  readonly sessions = new Map<string, RoomSession<R>>();
  readonly presenceStore = new PresenceStore<R>();
  readonly presenceType: RecordType<R> | null;
  readonly documentTypes: Set<string>;
  readonly schema: StoreSchema<R>;
  readonly serializedSchema: SerializedSchema;
  readonly internalTxnId = "SyncRoom.txn";
  private readonly disposables: (() => void)[] = [];
  private isRoomClosed = false;
  private lastDocumentClock = 0;
  private readonly log?: SyncLog;
  private readonly onSessionRemoved?: (sessionId: string) => void;
  private pruneTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly sessionIdleTimeout: number;
  private readonly storage: SyncStorage<R>;
  private readonly validateChanges?: ValidateChanges<R>;

  readonly pruneSessions = throttle(() => {
    if (this.pruneTimer) {
      clearTimeout(this.pruneTimer);
      this.pruneTimer = null;
    }

    for (const client of this.sessions.values()) {
      switch (client.state) {
        case RoomSessionState.Connected:
          if (
            timeSince(client.lastInteractionTime) > this.sessionIdleTimeout ||
            !client.socket.isOpen
          ) {
            this.cancelSession(client.sessionId);
          }
          break;
        case RoomSessionState.AwaitingConnectMessage:
          if (
            timeSince(client.sessionStartTime) > SESSION_START_WAIT_TIME ||
            !client.socket.isOpen
          ) {
            this.removeSession(client.sessionId);
          } else {
            this.scheduleFollowUpPrune();
          }
          break;
        case RoomSessionState.AwaitingRemoval:
          if (timeSince(client.cancellationTime) > SESSION_REMOVAL_WAIT_TIME) {
            this.removeSession(client.sessionId);
          } else {
            this.scheduleFollowUpPrune();
          }
          break;
        default:
          break;
      }
    }
  }, 1000);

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
    this.onSessionRemoved = opts.onSessionRemoved;
    this.storage = opts.storage;
    this.sessionIdleTimeout = opts.clientTimeout ?? SESSION_IDLE_TIMEOUT;
    this.validateChanges = opts.validateChanges;
    // A JSON round trip drops `undefined` so equality checks see wire shape.
    this.serializedSchema = JSON.parse(JSON.stringify(this.schema.serialize()));

    const types = Object.values(this.schema.types);
    this.documentTypes = new Set(
      types.filter((t) => t.scope === "document").map((t) => t.typeName)
    );
    const presenceTypes = types.filter((t) => t.scope === "presence");

    if (presenceTypes.length > 1) {
      throw new Error(
        `SyncRoom: exactly zero or one presence type is expected, but found ${presenceTypes.length}`
      );
    }

    this.presenceType = presenceTypes[0] ?? null;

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
      () => {
        this.pruneSessions.cancel();

        if (this.pruneTimer) {
          clearTimeout(this.pruneTimer);
          this.pruneTimer = null;
        }
      }
    );

    if (
      Number.isFinite(this.sessionIdleTimeout) &&
      this.sessionIdleTimeout > 0
    ) {
      this.disposables.push(
        interval(
          () => this.pruneSessions(),
          Math.min(2000, Math.floor(this.sessionIdleTimeout / 4))
        )
      );
    }
  }

  close() {
    this.isRoomClosed = true;

    for (const dispose of this.disposables) {
      dispose();
    }

    for (const session of this.sessions.values()) {
      this.clearDebounceTimer(session);

      try {
        session.socket.close();
      } catch {
        // One bad socket must not leave the rest open.
      }
    }

    this.sessions.clear();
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
    if (this.isRoomClosed) {
      socket.close();
      return;
    }

    const existing = this.sessions.get(sessionId);

    if (existing) {
      this.clearDebounceTimer(existing);
    }

    this.sessions.set(sessionId, {
      presenceId: existing?.presenceId ?? this.presenceType?.createId() ?? null,
      sessionId,
      sessionStartTime: Date.now(),
      socket,
      state: RoomSessionState.AwaitingConnectMessage,
    });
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
          this.sendMessage(session.sessionId, { type: "pong" });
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

  // Server-side writes (`SocketRoom.updateStore`) push without a session.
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

    const { result, documentClock, changes } = this.storage.transaction(
      (txn) => {
        this.broadcastChanges(txn);
        const docChanges: ActualChanges<R> = { diffs: null };
        const presenceChanges: ActualChanges<R> = { diffs: null };

        if (this.presenceType && session?.presenceId && message.presence) {
          // The room owns the presence id; the client's id and typeName are
          // overwritten.
          const id = session.presenceId;
          const { typeName } = this.presenceType;
          const [type, value] = message.presence;
          const change =
            type === RecordOpType.Put
              ? this.stagePut(this.presenceStore, id, {
                  ...value,
                  id,
                  typeName,
                } as R)
              : this.stagePatch(this.presenceStore, id, {
                  ...value,
                  id: [ValueOpType.Put, id],
                  typeName: [ValueOpType.Put, typeName],
                });

          if (change) {
            applyChange(this.presenceStore, presenceChanges, change);
          }
        }

        if (message.diff) {
          const staged = this.stageDocumentDiff(txn, session, message.diff);

          for (const change of this.checkInvariants(txn, staged)) {
            applyChange(txn, docChanges, change);
          }
        }

        return { docChanges, presenceChanges };
      },
      { emitChanges: "when-different", id: this.internalTxnId }
    );

    this.lastDocumentClock = documentClock;

    if (changes && session) {
      result.docChanges.diffs = {
        diff: changes,
        networkDiff: toNetworkDiff(changes),
      };
    }

    if (session) {
      const networkDiff = result.docChanges.diffs?.networkDiff;
      const action = isEqual(networkDiff, message.diff)
        ? "commit"
        : networkDiff
          ? { rebaseWithDiff: networkDiff }
          : "discard";
      this.sendMessage(session.sessionId, {
        action,
        clientClock: message.clientClock,
        serverClock: documentClock,
        type: "push_result",
      });
    }

    const { docChanges, presenceChanges } = result;

    if (docChanges.diffs || presenceChanges.diffs) {
      this.broadcastPatch(
        {
          deletes: [
            ...(docChanges.diffs?.diff.deletes ?? []),
            ...(presenceChanges.diffs?.diff.deletes ?? []),
          ],
          puts: {
            ...docChanges.diffs?.diff.puts,
            ...presenceChanges.diffs?.diff.puts,
          },
        },
        {
          ...docChanges.diffs?.networkDiff,
          ...presenceChanges.diffs?.networkDiff,
        },
        session?.sessionId
      );
    }
  }

  handleClose(sessionId: string) {
    this.cancelSession(sessionId);
  }

  rejectSession(sessionId: string, fatalReason?: string) {
    if (this.sessions.has(sessionId)) {
      this.removeSession(sessionId, fatalReason);
    }
  }

  // Needs the id, not the session: the session may be gone when the timer
  // fires.
  flushDataMessages(sessionId: string) {
    const session = this.sessions.get(sessionId);

    if (!session || session.state !== RoomSessionState.Connected) {
      return;
    }

    session.debounceTimer = null;

    if (session.outstandingDataMessages.length === 0) {
      return;
    }

    const data = session.outstandingDataMessages;
    session.outstandingDataMessages = [];

    if (session.socket.isOpen) {
      session.socket.sendMessage({ data, type: "data" });
    } else {
      this.cancelSession(sessionId);
    }
  }

  private stageDocumentDiff(
    txn: SyncStorageTransaction<R>,
    session: RoomSession<R> | null,
    diff: NetworkDiff<R>
  ) {
    const staged: StagedChange<R>[] = [];

    for (const [id, op] of Object.entries(diff)) {
      switch (op[0]) {
        case RecordOpType.Put: {
          const record = op[1];

          if (!this.documentTypes.has(record?.typeName) || record.id !== id) {
            throw new SyncError(
              "invalid record",
              SyncErrorCloseEventReason.INVALID_RECORD
            );
          }

          const prev = txn.get(id) ?? null;

          // A put must not relabel an existing record's type.
          if (session && prev && prev.typeName !== record.typeName) {
            this.log?.warn?.("skipping put that changes typeName", id);
            continue;
          }

          const change = this.stagePut(txn, id, record);

          if (change) {
            staged.push(change);
          }
          break;
        }
        case RecordOpType.Patch: {
          const change = this.stagePatch(txn, id, op[1]);

          if (change) {
            staged.push(change);
          }
          break;
        }
        case RecordOpType.Remove: {
          const prev = txn.get(id);

          if (prev) {
            staged.push({ id, next: null, prev, type: "delete" });
          }
          break;
        }
        default:
          throw new SyncError(
            "invalid record op",
            SyncErrorCloseEventReason.INVALID_RECORD
          );
      }
    }

    return staged;
  }

  private checkInvariants(
    txn: SyncStorageTransaction<R>,
    staged: StagedChange<R>[]
  ) {
    if (!this.validateChanges || staged.length === 0) {
      return staged;
    }

    const next = new Map(staged.map((change) => [change.id, change.next]));

    try {
      this.validateChanges(
        (id) => (next.has(id) ? (next.get(id) ?? undefined) : txn.get(id)),
        [...next.keys()],
        () => stagedValues(txn.values(), next)
      );
      return staged;
    } catch (error) {
      this.log?.warn?.("push failed validateChanges; discarding", error);
      return [];
    }
  }

  private stagePut(
    storage: MinimalDocStore<R>,
    id: string,
    state: R
  ): StagedChange<R> | null {
    const doc = storage.get(id);

    if (doc) {
      const diff = diffAndValidateRecord(doc, state, this.getRecordType(doc));
      return diff ? { diff, id, next: state, prev: doc, type: "update" } : null;
    }

    validateRecord(state, this.getRecordType(state));
    return { id, next: state, prev: null, type: "create" };
  }

  private stagePatch(
    storage: MinimalDocStore<R>,
    id: string,
    patch: ObjectDiff
  ): StagedChange<R> | null {
    const doc = storage.get(id);

    if (!doc) {
      return null;
    }

    const result = applyAndDiffRecord(doc, patch, this.getRecordType(doc));
    return result
      ? { diff: result[0], id, next: result[1], prev: doc, type: "update" }
      : null;
  }

  private getRecordType(record: R) {
    const recordType = this.schema.getType(record?.typeName);

    if (!recordType) {
      throw new SyncError(
        "invalid record",
        SyncErrorCloseEventReason.INVALID_RECORD
      );
    }

    return recordType;
  }

  private handleConnectRequest(
    session: RoomSession<R>,
    message: Extract<ClientSentEvent<R>, { type: "connect" }>
  ) {
    if (message.protocolVersion !== SYNC_PROTOCOL_VERSION) {
      this.rejectSession(
        session.sessionId,
        (message.protocolVersion ?? 0) < SYNC_PROTOCOL_VERSION
          ? SyncErrorCloseEventReason.CLIENT_TOO_OLD
          : SyncErrorCloseEventReason.SERVER_TOO_OLD
      );
      return;
    }

    // One schema version per room: no down migrations to serve older peers.
    if (!isEqual(message.schema, this.serializedSchema)) {
      this.rejectSession(
        session.sessionId,
        this.getVersionMismatchReason(message.schema)
      );
      return;
    }

    const { documentClock, result } = this.storage.transaction((txn) => {
      this.broadcastChanges(txn);
      const docChanges = txn.getChangesSince(message.lastServerClock);
      // The connecting session's own presence is excluded: it pushes fresh
      // presence right after connecting.
      const presenceDiff: NetworkDiff<R> = {};

      for (const presence of this.presenceStore.values()) {
        if (presence.id !== session.presenceId) {
          presenceDiff[presence.id] = [RecordOpType.Put, presence];
        }
      }

      return {
        connectRequestId: message.connectRequestId,
        diff: {
          ...presenceDiff,
          ...(docChanges ? toNetworkDiff(docChanges.diff) : {}),
        },
        hydrationType: docChanges?.wipeAll ? "wipe_all" : "wipe_presence",
        protocolVersion: SYNC_PROTOCOL_VERSION,
        schema: this.schema.serialize(),
        serverClock: txn.getClock(),
        type: "connect",
      } satisfies Extract<ServerSentEvent<R>, { type: "connect" }>;
    });

    this.lastDocumentClock = documentClock;
    this.sessions.set(session.sessionId, {
      debounceTimer: null,
      lastInteractionTime: Date.now(),
      outstandingDataMessages: [],
      presenceId: session.presenceId,
      sessionId: session.sessionId,
      socket: session.socket,
      state: RoomSessionState.Connected,
    });
    this.sendMessage(session.sessionId, result);
  }

  // A client ahead of the room (newer or unknown migration sequences) means
  // the server is too old; anything else means the client is.
  private getVersionMismatchReason(theirSchema: SerializedSchema) {
    if (
      theirSchema?.schemaVersion !== this.serializedSchema.schemaVersion ||
      typeof theirSchema.sequences !== "object" ||
      theirSchema.sequences === null
    ) {
      return (theirSchema?.schemaVersion ?? 0) >
        this.serializedSchema.schemaVersion
        ? SyncErrorCloseEventReason.SERVER_TOO_OLD
        : SyncErrorCloseEventReason.CLIENT_TOO_OLD;
    }

    return this.schema.getMigrationsSince(theirSchema).ok
      ? SyncErrorCloseEventReason.CLIENT_TOO_OLD
      : SyncErrorCloseEventReason.SERVER_TOO_OLD;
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
      // The protocol has no wipe_all patch, so connected clients reconnect.
      this.forceAllReconnect();
      return;
    }

    this.broadcastPatch(changes.diff);
  }

  private forceAllReconnect() {
    for (const session of this.sessions.values()) {
      if (session.state === RoomSessionState.Connected) {
        this.removeSession(session.sessionId);
      }
    }
  }

  private broadcastPatch(
    diff: SyncForwardDiff<R>,
    networkDiff?: NetworkDiff<R>,
    sourceSessionId?: string
  ) {
    const patch = networkDiff ?? toNetworkDiff(diff);

    for (const session of this.sessions.values()) {
      if (
        session.state !== RoomSessionState.Connected ||
        session.sessionId === sourceSessionId
      ) {
        continue;
      }

      if (!session.socket.isOpen) {
        this.cancelSession(session.sessionId);
        continue;
      }

      this.sendMessage(session.sessionId, {
        diff: patch,
        serverClock: this.lastDocumentClock,
        type: "patch",
      });
    }
  }

  private sendMessage(
    sessionId: string,
    message: ServerSentEvent<R> | ServerSentDataEvent<R>
  ) {
    const session = this.sessions.get(sessionId);

    if (!session || session.state !== RoomSessionState.Connected) {
      this.log?.warn?.(
        "Tried to send message to a missing or disconnected session",
        message.type
      );
      return;
    }

    if (!session.socket.isOpen) {
      this.cancelSession(sessionId);
      return;
    }

    if (message.type !== "patch" && message.type !== "push_result") {
      // Non-data messages stay ordered after data already queued.
      if (message.type !== "pong") {
        this.flushDataMessages(sessionId);
      }

      session.socket.sendMessage(message);
      return;
    }

    if (session.debounceTimer === null) {
      session.socket.sendMessage({ data: [message], type: "data" });
      session.debounceTimer = setTimeout(
        () => this.flushDataMessages(sessionId),
        DATA_MESSAGE_DEBOUNCE_INTERVAL
      );
    } else {
      session.outstandingDataMessages.push(message);
    }
  }

  private removeSession(sessionId: string, fatalReason?: string) {
    const session = this.sessions.get(sessionId);

    if (!session) {
      this.log?.warn?.("Tried to remove unknown session");
      return;
    }

    this.sessions.delete(sessionId);
    this.clearDebounceTimer(session);

    try {
      if (fatalReason) {
        session.socket.close(
          SyncErrorCloseEventCode,
          truncateCloseReason(fatalReason)
        );
      } else {
        session.socket.close();
      }
    } catch {
      // Closing twice is fine.
    }

    if (session.presenceId && this.presenceStore.get(session.presenceId)) {
      this.presenceStore.delete(session.presenceId);
      this.broadcastPatch({ deletes: [session.presenceId], puts: {} });
    }

    this.onSessionRemoved?.(sessionId);
  }

  private cancelSession(sessionId: string) {
    const session = this.sessions.get(sessionId);

    if (!session || session.state === RoomSessionState.AwaitingRemoval) {
      return;
    }

    this.clearDebounceTimer(session);
    this.sessions.set(sessionId, {
      cancellationTime: Date.now(),
      presenceId: session.presenceId,
      sessionId,
      socket: session.socket,
      state: RoomSessionState.AwaitingRemoval,
    });

    try {
      session.socket.close();
    } catch {
      // Closing twice is fine.
    }

    this.scheduleFollowUpPrune();
  }

  private scheduleFollowUpPrune() {
    if (this.isRoomClosed || this.pruneTimer) {
      return;
    }

    this.pruneTimer = setTimeout(
      this.pruneSessions,
      SESSION_REMOVAL_WAIT_TIME + 100
    );
  }

  private clearDebounceTimer(session: RoomSession<R>) {
    if (
      session.state === RoomSessionState.Connected &&
      session.debounceTimer !== null
    ) {
      clearTimeout(session.debounceTimer);
      session.debounceTimer = null;
      session.outstandingDataMessages = [];
    }
  }
}

export interface MinimalDocStore<R extends UnknownRecord> {
  delete(id: string): void;
  get(id: string): R | undefined;
  set(id: string, record: R): void;
}

export class PresenceStore<
  R extends UnknownRecord,
> implements MinimalDocStore<R> {
  private readonly presences = new Map<string, R>();

  get(id: string) {
    return this.presences.get(id);
  }

  set(id: string, state: R) {
    this.presences.set(id, state);
  }

  delete(id: string) {
    this.presences.delete(id);
  }

  values() {
    return this.presences.values();
  }
}

const applyChange = <R extends UnknownRecord>(
  storage: MinimalDocStore<R>,
  changes: ActualChanges<R>,
  change: StagedChange<R>
) => {
  changes.diffs ??= { diff: { deletes: [], puts: {} }, networkDiff: {} };
  const { diff, networkDiff } = changes.diffs;
  let op: RecordOp<R>;

  switch (change.type) {
    case "create":
      storage.set(change.id, change.next);
      op = [RecordOpType.Put, change.next];
      diff.puts[change.id] = change.next;
      break;
    case "update":
      storage.set(change.id, change.next);
      op = [RecordOpType.Patch, change.diff];
      diff.puts[change.id] = [change.prev, change.next];
      break;
    case "delete":
      storage.delete(change.id);
      op = [RecordOpType.Remove];
      diff.deletes.push(change.id);
      break;
  }

  networkDiff[change.id] = op;
};

const timeSince = (time: number) => Date.now() - time;

const truncateCloseReason = (reason: string) => {
  const encoder = new TextEncoder();
  const totalBytes = encoder.encode(reason).length;

  if (totalBytes <= MAX_CLOSE_REASON_BYTES) {
    return reason;
  }

  const suffix = (dropped: number) => `... (+${dropped} bytes)`;
  const budget = MAX_CLOSE_REASON_BYTES - suffix(totalBytes).length;
  let out = "";
  let outBytes = 0;

  for (const char of reason) {
    const charBytes = encoder.encode(char).length;

    if (outBytes + charBytes > budget) {
      break;
    }

    out += char;
    outBytes += charBytes;
  }

  return out + suffix(totalBytes - outBytes);
};

export function* stagedValues<R extends UnknownRecord>(
  current: Iterable<R>,
  next: ReadonlyMap<string, R | null>
) {
  for (const record of current) {
    if (!next.has(record.id)) {
      yield record;
    }
  }

  for (const record of next.values()) {
    if (record) {
      yield record;
    }
  }
}
