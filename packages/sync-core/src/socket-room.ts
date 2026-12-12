import type { StoreSnapshot, UnknownRecord } from "@punchpress/store";
import { InMemorySyncStorage } from "./in-memory-sync-storage";
import type { ClientSentEvent } from "./protocol";
import {
  type SocketRoomOptions,
  type SyncLog,
  toRoomSocket,
  type WebSocketMinimal,
} from "./socket-room-types";
import {
  type RoomStoreMethods,
  StoreUpdateContext,
} from "./store-update-context";
import { SyncErrorCloseEventReason } from "./sync-client";
import { type RoomSnapshot, SyncRoom, stagedValues } from "./sync-room";
import {
  convertStoreSnapshotToRoomSnapshot,
  loadSnapshotIntoStorage,
  type SyncStorage,
} from "./sync-storage";

export type {
  SocketRoomOptions,
  SyncLog,
  WebSocketMinimal,
} from "./socket-room-types";
export type { RoomStoreMethods } from "./store-update-context";

export class SocketRoom<R extends UnknownRecord = UnknownRecord> {
  readonly log?: SyncLog;
  readonly storage: SyncStorage<R>;
  private readonly disposables = new Set<() => void>();
  private readonly opts: SocketRoomOptions<R>;
  private readonly room: SyncRoom<R>;
  private readonly sessions = new Map<
    string,
    { socket: WebSocketMinimal; unlisten: () => void }
  >();

  constructor(opts: SocketRoomOptions<R>) {
    if (opts.storage && opts.initialSnapshot) {
      throw new Error(
        "Cannot provide both storage and initialSnapshot options"
      );
    }

    this.opts = opts;
    const storage =
      opts.storage ??
      new InMemorySyncStorage<R>({
        snapshot: convertStoreSnapshotToRoomSnapshot(
          opts.initialSnapshot ?? {
            documents: [],
            schema: opts.schema.serialize(),
          }
        ),
      });

    if (opts.onDataChange) {
      this.disposables.add(storage.onChange(() => opts.onDataChange?.()));
    }

    this.log = "log" in opts ? opts.log : { error: console.error };
    this.storage = storage;
    this.room = new SyncRoom<R>({
      clientTimeout: opts.clientTimeout,
      log: this.log,
      onSessionRemoved: (sessionId) => {
        this.sessions.delete(sessionId);
        this.opts.onSessionRemoved?.(this, {
          numSessionsRemaining: this.room.sessions.size,
          sessionId,
        });
      },
      schema: opts.schema,
      storage,
      validateChanges: opts.validateChanges,
    });
  }

  getNumActiveSessions() {
    return this.room.sessions.size;
  }

  handleSocketConnect({
    sessionId,
    socket,
  }: {
    sessionId: string;
    socket: WebSocketMinimal;
  }) {
    const onMessage = (event: { data: string }) =>
      this.handleSocketMessage(sessionId, event.data, socket);
    const onError = () => this.handleSocketError(sessionId, socket);
    const onClose = () => this.handleSocketClose(sessionId, socket);

    this.sessions.get(sessionId)?.unlisten();
    this.sessions.set(sessionId, {
      socket,
      unlisten: () => {
        socket.removeEventListener?.("message", onMessage);
        socket.removeEventListener?.("close", onClose);
        socket.removeEventListener?.("error", onError);
      },
    });
    this.room.handleNewSession({ sessionId, socket: toRoomSocket(socket) });
    socket.addEventListener?.("message", onMessage);
    socket.addEventListener?.("close", onClose);
    socket.addEventListener?.("error", onError);
  }

  handleSocketMessage(
    sessionId: string,
    message: string | AllowSharedBufferSource,
    socket?: WebSocketMinimal
  ) {
    const entry = this.sessions.get(sessionId);

    if (!entry) {
      this.log?.warn?.("Received message from unknown session", sessionId);
      return;
    }

    if (socket && entry.socket !== socket) {
      this.log?.warn?.("Ignoring message from superseded socket", sessionId);
      return;
    }

    try {
      const text =
        typeof message === "string"
          ? message
          : new TextDecoder().decode(message);
      this.room.handleMessage(
        sessionId,
        JSON.parse(text) as ClientSentEvent<R>
      );
      this.room.pruneSessions();
    } catch (error) {
      this.log?.error?.(error);
      this.room.rejectSession(
        sessionId,
        SyncErrorCloseEventReason.UNKNOWN_ERROR
      );
    }
  }

  handleSocketError(sessionId: string, socket?: WebSocketMinimal) {
    if (!this.isSupersededSocket(sessionId, socket)) {
      this.room.handleClose(sessionId);
    }
  }

  handleSocketClose(sessionId: string, socket?: WebSocketMinimal) {
    if (!this.isSupersededSocket(sessionId, socket)) {
      this.room.handleClose(sessionId);
    }
  }

  getCurrentDocumentClock() {
    return this.storage.getClock();
  }

  getRecord(id: string): R | undefined {
    return this.storage.transaction((txn) => structuredClone(txn.get(id)))
      .result;
  }

  getCurrentSnapshot(): RoomSnapshot {
    if (!this.storage.getSnapshot) {
      throw new Error(
        "getCurrentSnapshot is not supported for this storage type"
      );
    }

    return this.storage.getSnapshot();
  }

  getPresenceRecords() {
    const result: Record<string, R> = {};

    for (const presence of this.room.presenceStore.values()) {
      result[presence.id] = presence;
    }

    return result;
  }

  loadSnapshot(snapshot: RoomSnapshot | StoreSnapshot<R>) {
    this.storage.transaction((txn) => {
      loadSnapshotIntoStorage(txn, this.room.schema, snapshot);
    });
  }

  async updateStore(
    updater: (store: RoomStoreMethods<R>) => void | Promise<void>
  ) {
    if (this.isClosed()) {
      throw new Error("Cannot update store on a closed room");
    }

    const records = this.storage.transaction((txn) =>
      Object.fromEntries(txn.entries())
    ).result;
    const context = new StoreUpdateContext<R>(records, this.room.schema);

    try {
      await updater(context);
    } finally {
      context.close();
    }

    const { deletes, puts } = context.updates;
    this.storage.transaction((txn) => {
      const next = new Map<string, R | null>([
        ...Object.entries(puts),
        ...[...deletes].map((id) => [id, null] as [string, null]),
      ]);
      this.opts.validateChanges?.(
        (id) => (next.has(id) ? (next.get(id) ?? undefined) : txn.get(id)),
        [...next.keys()],
        () => stagedValues(txn.values(), next)
      );

      for (const [id, record] of Object.entries(puts)) {
        txn.set(id, record);
      }

      for (const id of deletes) {
        txn.delete(id);
      }
    });
  }

  closeSession(sessionId: string, fatalReason?: string) {
    this.room.rejectSession(sessionId, fatalReason);
  }

  close() {
    this.room.close();

    for (const dispose of this.disposables) {
      dispose();
    }

    this.disposables.clear();
  }

  isClosed() {
    return this.room.isClosed();
  }

  private isSupersededSocket(sessionId: string, socket?: WebSocketMinimal) {
    const entry = socket && this.sessions.get(sessionId);
    return !!entry && entry.socket !== socket;
  }
}
