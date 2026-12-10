import type { SerializedStore } from "./migrate";
import type { RecordScope, UnknownRecord } from "./record-type";
import {
  createEmptyRecordsDiff,
  filterRecordsDiff,
  isRecordsDiffEmpty,
  type RecordsDiff,
  reverseRecordsDiff,
  squashRecordDiffsMutable,
} from "./records-diff";
import type { StoreSchema, StoreSnapshot } from "./store-schema";

// Mirrors tldraw `packages/store/src/lib/Store.ts`. Records live in an
// immutable object replaced once per outermost `atomic` instead of signals,
// so Zustand selectors and React can subscribe by reference.

export type ChangeSource = "remote" | "user";

export interface HistoryEntry<R extends UnknownRecord> {
  changes: RecordsDiff<R>;
  source: ChangeSource;
}

export type StoreListener<R extends UnknownRecord> = (
  entry: HistoryEntry<R>
) => void;

export interface StoreListenerFilters {
  scope: RecordScope | "all";
  source: ChangeSource | "all";
}

type HistoryInterceptor<R extends UnknownRecord> = (
  entry: HistoryEntry<R>,
  source: ChangeSource
) => void;

export class Store<R extends UnknownRecord = UnknownRecord> {
  readonly schema: StoreSchema<R>;
  private atomicDepth = 0;
  private draft: Record<string, R> | null = null;
  // Readers get immutable snapshots: a draft handed out by getRecords is
  // copied before the next write so identity still means "unchanged".
  private isDraftShared = false;
  private readonly interceptors = new Set<HistoryInterceptor<R>>();
  private isMergingRemoteChanges = false;
  private readonly listeners = new Set<{
    filters: StoreListenerFilters;
    onHistory: StoreListener<R>;
  }>();
  private pending: RecordsDiff<R> | null = null;
  private records: Readonly<Record<string, R>> = {};
  private strictDepth = 0;

  constructor({
    initialData,
    schema,
  }: {
    initialData?: SerializedStore<R>;
    schema: StoreSchema<R>;
  }) {
    this.schema = schema;

    if (initialData) {
      const records: Record<string, R> = {};

      for (const record of Object.values(initialData)) {
        records[record.id] = schema.validateRecord(record, null);
      }

      this.records = records;
    }
  }

  getRecords(): Readonly<Record<string, R>> {
    if (this.draft) {
      this.isDraftShared = true;
      return this.draft;
    }

    return this.records;
  }

  get<T extends R = R>(id: string): T | undefined {
    return (this.draft ?? this.records)[id] as T | undefined;
  }

  has(id: string) {
    return Object.hasOwn(this.draft ?? this.records, id);
  }

  allRecords(): R[] {
    return Object.values(this.draft ?? this.records);
  }

  put(records: readonly R[]) {
    this.atomic(() => {
      const diff = createEmptyRecordsDiff<R>();
      const draft = this.getDraft();

      for (const input of records) {
        const before = draft[input.id] ?? null;
        const record = this.schema.validateRecord(input, before, {
          strict: this.strictDepth > 0 || this.isMergingRemoteChanges,
        });

        if (record === before) {
          continue;
        }

        draft[record.id] = record;

        if (before) {
          diff.updated[record.id] = [before, record];
        } else {
          diff.added[record.id] = record;
        }
      }

      this.record(diff);
    });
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
    this.atomic(() => {
      const diff = createEmptyRecordsDiff<R>();
      const draft = this.getDraft();

      for (const id of ids) {
        const record = draft[id];

        if (!record) {
          continue;
        }

        delete draft[id];
        diff.removed[id] = record;
      }

      this.record(diff);
    });
  }

  clear() {
    this.remove(Object.keys(this.getRecords()));
  }

  // Groups writes into one listener notification. A throw rolls every write
  // in the outermost block back.
  atomic<T>(fn: () => T): T {
    this.atomicDepth += 1;
    let didThrow = true;

    try {
      const result = fn();
      didThrow = false;
      return result;
    } finally {
      this.atomicDepth -= 1;

      if (this.atomicDepth === 0) {
        if (didThrow) {
          this.abort();
        } else {
          this.flush();
        }
      }
    }
  }

  mergeRemoteChanges(fn: () => void) {
    if (this.atomicDepth > 0) {
      throw new Error("Cannot merge remote changes inside an atomic block.");
    }

    this.isMergingRemoteChanges = true;

    try {
      this.atomic(fn);
    } finally {
      this.isMergingRemoteChanges = false;
    }
  }

  applyDiff(diff: RecordsDiff<R>) {
    this.atomic(() => {
      this.put([
        ...Object.values(diff.added),
        ...Object.values(diff.updated).map(([, to]) => to),
      ]);
      this.remove(Object.keys(diff.removed));
    });
  }

  extractingChanges(fn: () => void): RecordsDiff<R> {
    const changes = createEmptyRecordsDiff<R>();
    const dispose = this.listen(({ changes: next }) => {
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
      filters: { scope: filters.scope ?? "all", source: filters.source ?? "all" },
      onHistory,
    };
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // Sees every change as it is written, before listeners run, like tldraw's
  // `addHistoryInterceptor`. The history manager records undo steps here.
  addHistoryInterceptor(fn: HistoryInterceptor<R>) {
    this.interceptors.add(fn);
    return () => {
      this.interceptors.delete(fn);
    };
  }

  filterChangesByScope(changes: RecordsDiff<R>, scope: RecordScope) {
    return filterRecordsDiff(
      changes,
      (record) => this.schema.getType(record.typeName)?.scope === scope
    );
  }

  serialize(scope: RecordScope | "all" = "document"): SerializedStore<R> {
    const result: SerializedStore<R> = {};

    for (const record of this.allRecords()) {
      if (
        scope === "all" ||
        this.schema.getType(record.typeName)?.scope === scope
      ) {
        result[record.id] = record;
      }
    }

    return result;
  }

  getStoreSnapshot(scope: RecordScope | "all" = "document"): StoreSnapshot<R> {
    return { schema: this.schema.serialize(), store: this.serialize(scope) };
  }

  migrateSnapshot(snapshot: StoreSnapshot<R>): StoreSnapshot<R> {
    const result = this.schema.migrateStoreSnapshot(snapshot);

    if (result.type === "error") {
      throw new Error(`Failed to migrate snapshot: ${result.reason}`);
    }

    return { schema: this.schema.serialize(), store: result.value };
  }

  // Replaces every document record with the snapshot's. Session and presence
  // records stay.
  loadStoreSnapshot(snapshot: StoreSnapshot<R>) {
    const migrated = this.migrateSnapshot(snapshot);
    this.strictDepth += 1;

    try {
      this.loadMigratedSnapshot(migrated);
    } finally {
      this.strictDepth -= 1;
    }
  }

  private loadMigratedSnapshot(migrated: StoreSnapshot<R>) {
    this.atomic(() => {
      this.remove(
        Object.keys(this.serialize("document")).filter(
          (id) => !Object.hasOwn(migrated.store, id)
        )
      );
      this.put(Object.values(migrated.store));
    });
  }

  private getDraft() {
    if (!this.draft || this.isDraftShared) {
      this.draft = { ...(this.draft ?? this.records) };
      this.isDraftShared = false;
    }

    return this.draft;
  }

  private get source(): ChangeSource {
    return this.isMergingRemoteChanges ? "remote" : "user";
  }

  private record(diff: RecordsDiff<R>) {
    if (isRecordsDiffEmpty(diff)) {
      return;
    }

    this.pending ??= createEmptyRecordsDiff<R>();
    squashRecordDiffsMutable(this.pending, [diff]);

    for (const interceptor of this.interceptors) {
      interceptor({ changes: diff, source: this.source }, this.source);
    }
  }

  private abort() {
    const pending = this.pending;
    this.draft = null;
    this.pending = null;

    if (!pending) {
      return;
    }

    const reverse = reverseRecordsDiff(pending);

    for (const interceptor of this.interceptors) {
      interceptor({ changes: reverse, source: this.source }, this.source);
    }
  }

  private flush() {
    const changes = this.pending;
    const source = this.source;

    if (this.draft) {
      this.records = this.draft;
      this.draft = null;
    }

    this.pending = null;

    if (!changes || isRecordsDiffEmpty(changes)) {
      return;
    }

    let firstError: unknown = null;

    for (const { filters, onHistory } of [...this.listeners]) {
      if (filters.source !== "all" && filters.source !== source) {
        continue;
      }

      const scoped =
        filters.scope === "all"
          ? changes
          : this.filterChangesByScope(changes, filters.scope);

      if (isRecordsDiffEmpty(scoped)) {
        continue;
      }

      try {
        onHistory({ changes: scoped, source });
      } catch (error) {
        firstError ??= error;
      }
    }

    if (firstError) {
      throw firstError;
    }
  }
}
