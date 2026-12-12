// Mirrors tldraw `sync-core/src/lib/InMemorySyncStorage.ts`.
import type { SerializedSchema, UnknownRecord } from "@punchpress/store";
import type { RoomSnapshot } from "./sync-room";
import type {
  SyncForwardDiff,
  SyncStorage,
  SyncStorageChange,
  SyncStorageChangesSince,
  SyncStorageTransaction,
  SyncStorageTransactionOptions,
  SyncStorageTransactionResult,
} from "./sync-storage";
import { throttle } from "./throttle";

const TOMBSTONE_PRUNE_BUFFER_SIZE = 1000;
const MAX_TOMBSTONES = 5000;

interface StoredDocument<R extends UnknownRecord> {
  lastChangedClock: number;
  state: R;
}

export class InMemorySyncStorage<
  R extends UnknownRecord,
> implements SyncStorage<R> {
  documentClock: number;
  readonly documents: Map<string, StoredDocument<R>>;
  schema: SerializedSchema;
  tombstoneHistoryStartsAtClock: number;
  readonly tombstones: Map<string, number>;
  private readonly listeners = new Set<(arg: SyncStorageChange) => unknown>();

  readonly pruneTombstones = throttle(() => {
    if (this.tombstones.size <= MAX_TOMBSTONES) {
      return;
    }

    const tombstones = [...this.tombstones.entries()]
      .map(([id, clock]) => ({ clock, id }))
      .sort((a, b) => a.clock - b.clock);
    let cutoff =
      TOMBSTONE_PRUNE_BUFFER_SIZE + tombstones.length - MAX_TOMBSTONES;

    // Never cut through one clock value's history.
    while (
      cutoff < tombstones.length &&
      tombstones[cutoff - 1]?.clock === tombstones[cutoff]?.clock
    ) {
      cutoff++;
    }

    this.tombstoneHistoryStartsAtClock =
      tombstones[cutoff]?.clock ?? this.documentClock;

    for (const { id } of tombstones.slice(0, cutoff)) {
      this.tombstones.delete(id);
    }
  }, 1000);

  constructor({
    onChange,
    snapshot,
  }: {
    onChange?: (arg: SyncStorageChange) => unknown;
    snapshot: RoomSnapshot;
  }) {
    let maxClock = 0;
    this.documents = new Map();

    for (const doc of snapshot.documents) {
      maxClock = Math.max(maxClock, doc.lastChangedClock);
      this.documents.set(doc.state.id, {
        lastChangedClock: doc.lastChangedClock,
        state: doc.state as R,
      });
    }

    const tombstoneEntries = Object.entries(snapshot.tombstones ?? {});

    for (const [, clock] of tombstoneEntries) {
      maxClock = Math.max(maxClock, clock);
    }

    this.documentClock = Math.max(
      maxClock,
      snapshot.documentClock ?? snapshot.clock ?? 0
    );
    this.tombstoneHistoryStartsAtClock = Math.min(
      snapshot.tombstoneHistoryStartsAtClock ?? this.documentClock,
      this.documentClock
    );
    // Without a schema, every migration runs (tldraw's earliest version).
    this.schema = snapshot.schema ?? { schemaVersion: 2, sequences: {} };
    this.tombstones = new Map(
      this.tombstoneHistoryStartsAtClock === this.documentClock
        ? []
        : tombstoneEntries
    );

    if (onChange) {
      this.onChange(onChange);
    }
  }

  onChange(callback: (arg: SyncStorageChange) => unknown) {
    // Deferred like tldraw's MicrotaskNotifier: no callback for changes made
    // before registration.
    let isRemoved = false;
    queueMicrotask(() => {
      if (!isRemoved) {
        this.listeners.add(callback);
      }
    });

    return () => {
      isRemoved = true;
      this.listeners.delete(callback);
    };
  }

  transaction<T>(
    callback: (txn: SyncStorageTransaction<R>) => T,
    opts?: SyncStorageTransactionOptions
  ): SyncStorageTransactionResult<T, R> {
    const clockBefore = this.documentClock;
    const txn = new InMemorySyncStorageTransaction<R>(this);
    let result: T;
    let changes: SyncForwardDiff<R> | undefined;

    try {
      result = callback(txn);

      if (opts?.emitChanges === "always") {
        changes = txn.getChangesSince(clockBefore)?.diff;
      }
    } catch (error) {
      // Signals rolled tldraw's transaction back; here the undo log does.
      txn.rollback();
      throw error;
    } finally {
      txn.close();
    }

    const didChange = this.documentClock > clockBefore;

    if (didChange) {
      const change = { documentClock: this.documentClock, id: opts?.id };
      queueMicrotask(() => {
        for (const listener of this.listeners) {
          try {
            listener(change);
          } catch (error) {
            console.error("Error in sync storage listener", error);
          }
        }
      });
    }

    return { changes, didChange, documentClock: this.documentClock, result };
  }

  getClock() {
    return this.documentClock;
  }

  getSnapshot(): RoomSnapshot {
    return {
      documentClock: this.documentClock,
      documents: [...this.documents.values()],
      schema: this.schema,
      tombstoneHistoryStartsAtClock: this.tombstoneHistoryStartsAtClock,
      tombstones: Object.fromEntries(this.tombstones),
    };
  }
}

class InMemorySyncStorageTransaction<
  R extends UnknownRecord,
> implements SyncStorageTransaction<R> {
  private clock: number;
  private didIncrementClock = false;
  private isClosed = false;
  private readonly storage: InMemorySyncStorage<R>;
  private readonly undoLog: (() => void)[] = [];

  constructor(storage: InMemorySyncStorage<R>) {
    this.storage = storage;
    this.clock = storage.documentClock;
  }

  close() {
    this.isClosed = true;
  }

  rollback() {
    for (const undo of this.undoLog.reverse()) {
      undo();
    }
  }

  getClock() {
    return this.clock;
  }

  get(id: string) {
    this.assertOpen();
    return this.storage.documents.get(id)?.state;
  }

  set(id: string, record: R) {
    this.assertOpen();

    if (id !== record.id) {
      throw new Error("Record id mismatch: key does not match record.id");
    }

    const clock = this.getNextClock();
    this.remember(this.storage.tombstones, id);
    this.storage.tombstones.delete(id);
    this.remember(this.storage.documents, id);
    this.storage.documents.set(id, { lastChangedClock: clock, state: record });
  }

  delete(id: string) {
    this.assertOpen();

    if (!this.storage.documents.has(id)) {
      return;
    }

    const clock = this.getNextClock();
    this.remember(this.storage.documents, id);
    this.storage.documents.delete(id);
    this.remember(this.storage.tombstones, id);
    this.storage.tombstones.set(id, clock);
    this.storage.pruneTombstones();
  }

  *entries(): IterableIterator<[string, R]> {
    this.assertOpen();

    for (const [id, doc] of this.storage.documents) {
      yield [id, doc.state];
    }
  }

  *keys(): IterableIterator<string> {
    this.assertOpen();
    yield* this.storage.documents.keys();
  }

  *values(): IterableIterator<R> {
    this.assertOpen();

    for (const doc of this.storage.documents.values()) {
      yield doc.state;
    }
  }

  getSchema() {
    this.assertOpen();
    return this.storage.schema;
  }

  setSchema(schema: SerializedSchema) {
    this.assertOpen();
    const previous = this.storage.schema;
    this.undoLog.push(() => {
      this.storage.schema = previous;
    });
    this.storage.schema = schema;
  }

  getChangesSince(sinceClock: number): SyncStorageChangesSince<R> | undefined {
    this.assertOpen();
    const clock = this.storage.documentClock;

    if (sinceClock === clock) {
      return;
    }

    // A clock from the future means something went wrong: start over.
    const since = sinceClock > clock ? -1 : sinceClock;
    const diff: SyncForwardDiff<R> = { deletes: [], puts: {} };
    const wipeAll = since < this.storage.tombstoneHistoryStartsAtClock;

    for (const doc of this.storage.documents.values()) {
      if (wipeAll || doc.lastChangedClock > since) {
        diff.puts[doc.state.id] = doc.state;
      }
    }

    if (!wipeAll) {
      for (const [id, tombstoneClock] of this.storage.tombstones) {
        if (tombstoneClock > since) {
          diff.deletes.push(id);
        }
      }
    }

    return { diff, wipeAll };
  }

  private assertOpen() {
    if (this.isClosed) {
      throw new Error("Transaction has ended");
    }
  }

  private getNextClock() {
    if (!this.didIncrementClock) {
      this.didIncrementClock = true;
      const previous = this.storage.documentClock;
      this.undoLog.push(() => {
        this.storage.documentClock = previous;
      });
      this.storage.documentClock = previous + 1;
      this.clock = this.storage.documentClock;
    }

    return this.clock;
  }

  private remember<V>(map: Map<string, V>, id: string) {
    const had = map.has(id);
    const previous = map.get(id);
    this.undoLog.push(() => {
      if (had) {
        map.set(id, previous as V);
      } else {
        map.delete(id);
      }
    });
  }
}
