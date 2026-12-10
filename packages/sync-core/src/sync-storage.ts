// Mirrors tldraw `sync-core/src/lib/TLSyncStorage.ts`.
import {
  areRecordsEqual as isEqual,
  type SerializedSchema,
  type StoreSchema,
  type StoreSnapshot,
  type UnknownRecord,
} from "@punchpress/store";
import { diffRecord, type NetworkDiff, RecordOpType } from "./diff";
import type { RoomSnapshot } from "./sync-room";

export interface SyncStorageTransaction<R extends UnknownRecord> {
  delete(id: string): void;
  entries(): IterableIterator<[string, R]>;
  get(id: string): R | undefined;
  getChangesSince(sinceClock: number): SyncStorageChangesSince<R> | undefined;
  getClock(): number;
  getSchema(): SerializedSchema;
  keys(): IterableIterator<string>;
  set(id: string, record: R): void;
  setSchema(schema: SerializedSchema): void;
  values(): IterableIterator<R>;
}

export interface SyncStorageTransactionOptions {
  // 'always' returns the forward diff; in-memory storage applies writes
  // verbatim, so 'when-different' returns nothing.
  emitChanges?: "always" | "when-different";
  id?: string;
}

export interface SyncStorage<R extends UnknownRecord> {
  getClock(): number;
  getSnapshot?(): RoomSnapshot;
  onChange(callback: (arg: SyncStorageChange) => unknown): () => void;
  transaction<T>(
    callback: (txn: SyncStorageTransaction<R>) => T,
    opts?: SyncStorageTransactionOptions
  ): SyncStorageTransactionResult<T, R>;
}

export interface SyncStorageChange {
  documentClock: number;
  id?: string;
}

export interface SyncStorageTransactionResult<
  T,
  R extends UnknownRecord = UnknownRecord,
> {
  changes?: SyncForwardDiff<R>;
  didChange: boolean;
  documentClock: number;
  result: T;
}

export interface SyncForwardDiff<R extends UnknownRecord> {
  deletes: string[];
  puts: Record<string, R | [before: R, after: R]>;
}

export interface SyncStorageChangesSince<R extends UnknownRecord> {
  diff: SyncForwardDiff<R>;
  wipeAll: boolean;
}

export const toNetworkDiff = <R extends UnknownRecord>(
  diff: SyncForwardDiff<R>
): NetworkDiff<R> => {
  const networkDiff: NetworkDiff<R> = {};

  for (const [id, put] of Object.entries(diff.puts)) {
    if (Array.isArray(put)) {
      const patch = diffRecord(put[0], put[1]);

      if (patch) {
        networkDiff[id] = [RecordOpType.Patch, patch];
      }
    } else {
      networkDiff[id] = [RecordOpType.Put, put];
    }
  }

  for (const id of diff.deletes) {
    networkDiff[id] = [RecordOpType.Remove];
  }

  return networkDiff;
};

export const loadSnapshotIntoStorage = <R extends UnknownRecord>(
  txn: SyncStorageTransaction<R>,
  schema: StoreSchema<R>,
  input: RoomSnapshot | StoreSnapshot<R>
) => {
  const snapshot = convertStoreSnapshotToRoomSnapshot(input);

  if (!snapshot.schema) {
    throw new Error("Schema is required");
  }

  const docIds = new Set<string>();

  for (const doc of snapshot.documents) {
    docIds.add(doc.state.id);

    if (!isEqual(txn.get(doc.state.id), doc.state)) {
      txn.set(doc.state.id, doc.state as R);
    }
  }

  for (const id of Array.from(txn.keys())) {
    if (!docIds.has(id)) {
      txn.delete(id);
    }
  }

  txn.setSchema(snapshot.schema);
  migrateStorage(txn, schema);
};

export const convertStoreSnapshotToRoomSnapshot = (
  snapshot: RoomSnapshot | StoreSnapshot<UnknownRecord>
): RoomSnapshot => {
  if ("documents" in snapshot) {
    return snapshot;
  }

  return {
    clock: 0,
    documentClock: 0,
    documents: Object.values(snapshot.store).map((state) => ({
      lastChangedClock: 0,
      state,
    })),
    schema: snapshot.schema,
    tombstones: {},
  };
};

// tldraw `StoreSchema.migrateStorage`, up only, through the store's snapshot
// migrator.
export const migrateStorage = <R extends UnknownRecord>(
  txn: SyncStorageTransaction<R>,
  schema: StoreSchema<R>
) => {
  const persisted = txn.getSchema();
  const migrations = schema.getMigrationsSince(persisted);

  if (migrations.ok === false) {
    throw new Error(migrations.error);
  }

  if (migrations.value.length === 0) {
    return;
  }

  const store = Object.fromEntries(txn.entries());
  const result = schema.migrateStoreSnapshot({ schema: persisted, store });

  if (result.type === "error") {
    throw new Error(`Failed to migrate room storage: ${result.reason}`);
  }

  for (const [id, record] of Object.entries(result.value)) {
    if (!isEqual(record, store[id])) {
      txn.set(id, record);
    }
  }

  for (const id of Object.keys(store)) {
    if (!result.value[id]) {
      txn.delete(id);
    }
  }

  txn.setSchema(schema.serialize());
};
