import type { SerializedSchema, UnknownRecord } from "@punchpress/store";
import type {
  SyncForwardDiff,
  SyncStorageChangesSince,
  SyncStorageTransaction,
} from "./sync-storage";

export interface StoredDocument<R extends UnknownRecord> {
  lastChangedClock: number;
  state: R;
}

export interface InMemorySyncStorageState<R extends UnknownRecord> {
  documentClock: number;
  readonly documents: Map<string, StoredDocument<R>>;
  pruneTombstones(): void;
  schema: SerializedSchema;
  tombstoneHistoryStartsAtClock: number;
  readonly tombstones: Map<string, number>;
}

export class InMemorySyncStorageTransaction<
  R extends UnknownRecord,
> implements SyncStorageTransaction<R> {
  private clock: number;
  private didIncrementClock = false;
  private isClosed = false;
  private readonly storage: InMemorySyncStorageState<R>;
  private readonly undoLog: (() => void)[] = [];

  constructor(storage: InMemorySyncStorageState<R>) {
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
