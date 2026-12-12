import type { SerializedStore } from "./migrate";
import type { RecordScope, UnknownRecord } from "./record-type";
import {
  createEmptyRecordsDiff,
  type RecordsDiff,
  squashRecordDiffsMutable,
} from "./records-diff";
import type { StoreSchema, StoreSnapshot } from "./store-schema";
import { StoreSideEffects } from "./store-side-effects";
import {
  filterStoreChangesByScope,
  getSnapshotLoadChanges,
  migrateStoreSnapshot,
  serializeStoreRecords,
} from "./store-snapshots";
import { StoreTransaction } from "./store-transaction";
import type {
  ApplyDiffOptions,
  AtomicOptions,
  HistoryInterceptor,
  LaneOptions,
  StoreListener,
  StoreListenerFilters,
  StoreListenerRegistration,
} from "./store-types";

export type {
  ApplyDiffOptions,
  AtomicOptions,
  ChangeSource,
  HistoryEntry,
  LaneOptions,
  StoreListener,
  StoreListenerFilters,
} from "./store-types";

export class Store<R extends UnknownRecord = UnknownRecord> {
  readonly schema: StoreSchema<R>;
  readonly sideEffects = new StoreSideEffects<R>();
  private readonly interceptors = new Set<HistoryInterceptor<R>>();
  private readonly listeners = new Set<StoreListenerRegistration<R>>();
  private readonly transaction: StoreTransaction<R>;

  constructor({
    initialData,
    schema,
  }: {
    initialData?: SerializedStore<R>;
    schema: StoreSchema<R>;
  }) {
    this.schema = schema;
    this.transaction = new StoreTransaction({
      initialData,
      interceptors: this.interceptors,
      listeners: this.listeners,
      schema,
      sideEffects: this.sideEffects,
    });
  }

  getRecords(): Readonly<Record<string, R>> {
    return this.transaction.getRecords();
  }

  get<T extends R = R>(id: string): T | undefined {
    return this.transaction.get<T>(id);
  }

  has(id: string) {
    return this.transaction.has(id);
  }

  allRecords(): R[] {
    return this.transaction.allRecords();
  }

  put(records: readonly R[]) {
    this.transaction.put(records);
  }

  update<T extends R>(id: string, updater: (record: T) => T) {
    const existing = this.get<T>(id);

    if (!existing) {
      console.error(`Record ${id} not found. This is probably an error.`);
      return;
    }

    this.put([updater(existing)]);
  }

  remove(ids: readonly string[]) {
    this.transaction.remove(ids);
  }

  clear() {
    this.remove(Object.keys(this.getRecords()));
  }

  atomic<T>(fn: () => T, options: AtomicOptions = {}): T {
    return this.transaction.atomic(fn, options);
  }

  mergeRemoteChanges(fn: () => void) {
    this.transaction.mergeRemoteChanges(fn);
  }

  applyDiff(diff: RecordsDiff<R>, options: ApplyDiffOptions = {}) {
    this.transaction.applyDiff(diff, options);
  }

  extractingChanges(fn: () => void): RecordsDiff<R> {
    const changes = createEmptyRecordsDiff<R>();
    const dispose = this.addHistoryInterceptor(({ changes: next }) => {
      squashRecordDiffsMutable(changes, [next]);
    });

    try {
      this.atomic(fn);
      return changes;
    } finally {
      dispose();
    }
  }

  listen(
    onHistory: StoreListener<R>,
    filters: Partial<StoreListenerFilters> = {}
  ) {
    const listener = {
      filters: {
        scope: filters.scope ?? "all",
        source: filters.source ?? "all",
      },
      onHistory,
    };
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  addHistoryInterceptor(fn: HistoryInterceptor<R>) {
    this.interceptors.add(fn);
    return () => {
      this.interceptors.delete(fn);
    };
  }

  filterChangesByScope(changes: RecordsDiff<R>, scope: RecordScope) {
    return filterStoreChangesByScope(this.schema, changes, scope);
  }

  serialize(
    scope: RecordScope | "all" = "document",
    options: LaneOptions = {}
  ): SerializedStore<R> {
    return serializeStoreRecords(
      this.schema,
      this.allRecords(),
      scope,
      options
    );
  }

  getStoreSnapshot(
    scope: RecordScope | "all" = "document",
    options: LaneOptions = {}
  ): StoreSnapshot<R> {
    return {
      schema: this.schema.serialize(),
      store: this.serialize(scope, options),
    };
  }

  migrateSnapshot(snapshot: StoreSnapshot<R>): StoreSnapshot<R> {
    return migrateStoreSnapshot(this.schema, snapshot);
  }

  loadStoreSnapshot(snapshot: StoreSnapshot<R>, options: LaneOptions = {}) {
    const { incoming, removedIds } = getSnapshotLoadChanges(
      this.schema,
      this.allRecords(),
      snapshot,
      options
    );

    this.transaction.withStrict(() => {
      this.atomic(
        () => {
          this.remove(removedIds);
          this.put(incoming);
        },
        { runCallbacks: false }
      );
    });
  }
}
