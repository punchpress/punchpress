import type { SerializedSchema, UnknownRecord } from "@punchpress/store";
import {
  InMemorySyncStorageTransaction,
  type StoredDocument,
} from "./in-memory-sync-storage-transaction";
import type { RoomSnapshot } from "./sync-room";
import type {
  SyncForwardDiff,
  SyncStorage,
  SyncStorageChange,
  SyncStorageTransaction,
  SyncStorageTransactionOptions,
  SyncStorageTransactionResult,
} from "./sync-storage";
import { throttle } from "./throttle";

const TOMBSTONE_PRUNE_BUFFER_SIZE = 1000;
const MAX_TOMBSTONES = 5000;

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
