import type { SerializedStore } from "./migrate";
import type { UnknownRecord } from "./record-type";
import {
  createEmptyRecordsDiff,
  isRecordsDiffEmpty,
  type RecordsDiff,
  reverseRecordsDiff,
  squashRecordDiffsMutable,
} from "./records-diff";
import type { StoreSchema } from "./store-schema";
import type { StoreSideEffects } from "./store-side-effects";
import { notifyStoreListeners } from "./store-snapshots";
import type {
  ApplyDiffOptions,
  AtomicOptions,
  ChangeSource,
  HistoryInterceptor,
  StoreListenerRegistration,
} from "./store-types";
import {
  applyPutToDraft,
  applyRemoveToDraft,
  drainStoreAfterEvents,
  type StoreWriteContext,
} from "./store-writes";

export class StoreTransaction<R extends UnknownRecord> {
  private afterEvents: (() => void)[] = [];
  private atomicDepth = 0;
  private draft: Record<string, R> | null = null;
  private hasCallbackWrites = false;
  private readonly interceptors: Set<HistoryInterceptor<R>>;
  private isDraftShared = false;
  private isMergingRemoteChanges = false;
  private readonly listeners: Set<StoreListenerRegistration<R>>;
  private looseDepth = 0;
  private pending: RecordsDiff<R> | null = null;
  private records: Readonly<Record<string, R>> = {};
  private runCallbacks = true;
  private readonly schema: StoreSchema<R>;
  private readonly sideEffects: StoreSideEffects<R>;
  private strictDepth = 0;

  constructor({
    initialData,
    interceptors,
    listeners,
    schema,
    sideEffects,
  }: {
    initialData?: SerializedStore<R>;
    interceptors: Set<HistoryInterceptor<R>>;
    listeners: Set<StoreListenerRegistration<R>>;
    schema: StoreSchema<R>;
    sideEffects: StoreSideEffects<R>;
  }) {
    this.schema = schema;
    this.sideEffects = sideEffects;
    this.interceptors = interceptors;
    this.listeners = listeners;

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
      this.record(applyPutToDraft(this.createWriteContext(), records));
    });
  }

  remove(ids: readonly string[]) {
    this.atomic(() => {
      this.record(applyRemoveToDraft(this.createWriteContext(), ids));
    });
  }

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
        drainStoreAfterEvents(this.afterEvents);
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

  withStrict(fn: () => void) {
    this.strictDepth += 1;

    try {
      fn();
    } finally {
      this.strictDepth -= 1;
    }
  }

  private createWriteContext(): StoreWriteContext<R> {
    return {
      get: (id) => this.get(id),
      getDraft: () => this.getDraft(),
      isStrict: () =>
        this.strictDepth > 0 ||
        (this.isMergingRemoteChanges && this.looseDepth === 0),
      queueAfter: (event) => this.queueAfter(event),
      runCallbacks: () => this.runCallbacks,
      schema: this.schema,
      sideEffects: this.sideEffects,
      source: this.source,
    };
  }

  private queueAfter(event: () => void) {
    if (this.runCallbacks) {
      this.afterEvents.push(event);
      this.hasCallbackWrites = true;
    }
  }

  private finish(didThrow: boolean) {
    const source = this.source;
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

    notifyStoreListeners(this.listeners, this.schema, changes, source);
    return true;
  }
}
