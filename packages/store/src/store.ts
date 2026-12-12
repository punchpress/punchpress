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
import { StoreSideEffects } from "./store-side-effects";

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

export interface AtomicOptions {
  // False skips side-effect handlers for writes in this block (loads).
  runCallbacks?: boolean;
}

export interface ApplyDiffOptions extends AtomicOptions {
  // False keeps the cheap envelope check inside `mergeRemoteChanges`, for a
  // sync client re-applying its own local changes.
  strict?: boolean;
}

// Narrows serialization and snapshot loads to one record lane (see
// `RecordType.lane`); omitted means every lane.
export interface LaneOptions {
  lane?: string;
}

export interface StoreListenerFilters {
  scope: RecordScope | "all";
  source: ChangeSource | "all";
}

type HistoryInterceptor<R extends UnknownRecord> = (
  entry: HistoryEntry<R>,
  source: ChangeSource
) => void;

const MAX_AFTER_EVENTS = 10_000;

export class Store<R extends UnknownRecord = UnknownRecord> {
  readonly schema: StoreSchema<R>;
  readonly sideEffects = new StoreSideEffects<R>();
  private afterEvents: (() => void)[] = [];
  // Whether the open transaction wrote anything with callbacks on; only then
  // do operation-complete handlers run (loads stay silent).
  private hasCallbackWrites = false;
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
  private runCallbacks = true;
  private strictDepth = 0;
  private looseDepth = 0;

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
      const source = this.source;

      for (const input of records) {
        const before = this.get(input.id) ?? null;
        const candidate = this.runBeforeWrite(before, input, source);
        const record = this.schema.validateRecord(candidate, before, {
          strict:
            this.strictDepth > 0 ||
            (this.isMergingRemoteChanges && this.looseDepth === 0),
        });

        if (record === before) {
          continue;
        }

        this.getDraft()[record.id] = record;

        if (diff.added[record.id]) {
          diff.added[record.id] = record;
        } else if (before) {
          // Repeated ids in one put keep the first `from`.
          diff.updated[record.id] = [
            diff.updated[record.id]?.[0] ?? before,
            record,
          ];
          this.queueAfter(() =>
            this.sideEffects.handleAfterChange(before, record, source)
          );
        } else {
          diff.added[record.id] = record;
          this.queueAfter(() =>
            this.sideEffects.handleAfterCreate(record, source)
          );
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
      const source = this.source;

      for (const id of ids) {
        const record = this.get(id);

        if (
          !record ||
          (this.runCallbacks &&
            !this.sideEffects.handleBeforeDelete(record, source))
        ) {
          continue;
        }

        delete this.getDraft()[id];
        diff.removed[id] = record;
        this.queueAfter(() =>
          this.sideEffects.handleAfterDelete(record, source)
        );
      }

      this.record(diff);
    });
  }

  clear() {
    this.remove(Object.keys(this.getRecords()));
  }

  // Groups writes into one listener notification. A throw rolls every write
  // in the outermost block back. After handlers run before the block ends;
  // operation-complete handlers run once listeners have seen the change.
  atomic<T>(fn: () => T, { runCallbacks = true }: AtomicOptions = {}): T {
    const previousRunCallbacks = this.runCallbacks;
    const isOutermost = this.atomicDepth === 0;
    this.runCallbacks = isOutermost
      ? runCallbacks
      : previousRunCallbacks && runCallbacks;
    this.atomicDepth += 1;
    let didThrow = true;

    try {
      const result = fn();

      if (isOutermost) {
        this.drainAfterEvents();
      }

      didThrow = false;
      return result;
    } finally {
      this.atomicDepth -= 1;
      this.runCallbacks = previousRunCallbacks;

      if (isOutermost) {
        this.finish(didThrow);
      }
    }
  }

  mergeRemoteChanges(fn: () => void) {
    // Sync rebases nest merges (a failed rebase resets presence inside one).
    if (this.isMergingRemoteChanges) {
      fn();
      return;
    }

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

  applyDiff(
    diff: RecordsDiff<R>,
    { runCallbacks = true, strict = true }: ApplyDiffOptions = {}
  ) {
    this.looseDepth += strict ? 0 : 1;

    try {
      this.atomic(
        () => {
          this.put([
            ...Object.values(diff.added),
            ...Object.values(diff.updated).map(([, to]) => to),
          ]);
          this.remove(Object.keys(diff.removed));
        },
        { runCallbacks }
      );
    } finally {
      this.looseDepth -= strict ? 0 : 1;
    }
  }

  // Captures writes as they happen, so it also works inside an open
  // transaction (sync rebases run inside `mergeRemoteChanges`).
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

  serialize(
    scope: RecordScope | "all" = "document",
    { lane }: LaneOptions = {}
  ): SerializedStore<R> {
    const result: SerializedStore<R> = {};

    for (const record of this.allRecords()) {
      const type = this.schema.getType(record.typeName);

      if (
        (scope === "all" || type?.scope === scope) &&
        (lane === undefined || type?.lane === lane)
      ) {
        result[record.id] = record;
      }
    }

    return result;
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
    const result = this.schema.migrateStoreSnapshot(snapshot);

    if (result.type === "error") {
      throw new Error(`Failed to migrate snapshot: ${result.reason}`);
    }

    return { schema: this.schema.serialize(), store: result.value };
  }

  // Replaces the document records of `lane` (default: every lane) with the
  // snapshot's, without side effects. Session and presence records stay.
  loadStoreSnapshot(snapshot: StoreSnapshot<R>, options: LaneOptions = {}) {
    const migrated = this.migrateSnapshot(snapshot);
    const current = this.serialize("document", options);
    const isLoaded = (record: R) => {
      const type = this.schema.getType(record.typeName);
      return (
        type?.scope === "document" &&
        (options.lane === undefined || type.lane === options.lane)
      );
    };
    const incoming = Object.values(migrated.store).filter(isLoaded);
    const incomingIds = new Set(incoming.map((record) => record.id));
    this.strictDepth += 1;

    try {
      this.atomic(
        () => {
          this.remove(
            Object.keys(current).filter((id) => !incomingIds.has(id))
          );
          this.put(incoming);
        },
        { runCallbacks: false }
      );
    } finally {
      this.strictDepth -= 1;
    }
  }

  private runBeforeWrite(before: R | null, input: R, source: ChangeSource) {
    if (!this.runCallbacks) {
      return input;
    }

    return before
      ? this.sideEffects.handleBeforeChange(before, input, source)
      : this.sideEffects.handleBeforeCreate(input, source);
  }

  private queueAfter(event: () => void) {
    if (this.runCallbacks) {
      this.afterEvents.push(event);
      this.hasCallbackWrites = true;
    }
  }

  // Handlers may write; their writes queue further events in the same
  // transaction until none remain.
  private drainAfterEvents() {
    let remaining = MAX_AFTER_EVENTS;

    while (this.afterEvents.length > 0) {
      remaining -= 1;

      if (remaining < 0) {
        throw new Error("Store side effects did not settle (handler loop?).");
      }

      this.afterEvents.shift()?.();
    }
  }

  private finish(didThrow: boolean) {
    const source = this.source;
    // Listener and operation-complete writes are the local user's, not the
    // remote merge that triggered them.
    this.isMergingRemoteChanges = false;
    const hasCallbackWrites = this.hasCallbackWrites;
    this.afterEvents = [];
    this.hasCallbackWrites = false;

    if (didThrow) {
      this.abort(source);
      return;
    }

    if (this.flush(source) && hasCallbackWrites) {
      this.sideEffects.handleOperationComplete(source);
    }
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

  private abort(source: ChangeSource) {
    const pending = this.pending;
    this.draft = null;
    this.pending = null;

    if (!pending) {
      return;
    }

    const reverse = reverseRecordsDiff(pending);

    for (const interceptor of this.interceptors) {
      interceptor({ changes: reverse, source }, source);
    }
  }

  // Publishes the transaction; true when anything changed.
  private flush(source: ChangeSource) {
    const changes = this.pending;

    if (this.draft) {
      this.records = this.draft;
      this.draft = null;
    }

    this.pending = null;

    if (!changes || isRecordsDiffEmpty(changes)) {
      return false;
    }

    let firstError: Error | null = null;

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
      } catch (err) {
        firstError ??= err instanceof Error ? err : new Error(String(err));
      }
    }

    if (firstError) {
      throw firstError;
    }

    return true;
  }
}
