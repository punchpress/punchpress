import type { SerializedStore } from "./migrate";
import type { RecordScope, UnknownRecord } from "./record-type";
import {
  filterRecordsDiff,
  isRecordsDiffEmpty,
  type RecordsDiff,
} from "./records-diff";
import type { StoreSchema, StoreSnapshot } from "./store-schema";
import type {
  ChangeSource,
  LaneOptions,
  StoreListenerRegistration,
} from "./store-types";

export const filterStoreChangesByScope = <R extends UnknownRecord>(
  schema: StoreSchema<R>,
  changes: RecordsDiff<R>,
  scope: RecordScope
) => {
  return filterRecordsDiff(
    changes,
    (record) => schema.getType(record.typeName)?.scope === scope
  );
};

export const serializeStoreRecords = <R extends UnknownRecord>(
  schema: StoreSchema<R>,
  records: readonly R[],
  scope: RecordScope | "all" = "document",
  { lane }: LaneOptions = {}
): SerializedStore<R> => {
  const result: SerializedStore<R> = {};

  for (const record of records) {
    const type = schema.getType(record.typeName);

    if (
      (scope === "all" || type?.scope === scope) &&
      (lane === undefined || type?.lane === lane)
    ) {
      result[record.id] = record;
    }
  }

  return result;
};

export const migrateStoreSnapshot = <R extends UnknownRecord>(
  schema: StoreSchema<R>,
  snapshot: StoreSnapshot<R>
): StoreSnapshot<R> => {
  const result = schema.migrateStoreSnapshot(snapshot);

  if (result.type === "error") {
    throw new Error(`Failed to migrate snapshot: ${result.reason}`);
  }

  return { schema: schema.serialize(), store: result.value };
};

export const getSnapshotLoadChanges = <R extends UnknownRecord>(
  schema: StoreSchema<R>,
  allRecords: readonly R[],
  snapshot: StoreSnapshot<R>,
  options: LaneOptions = {}
) => {
  const migrated = migrateStoreSnapshot(schema, snapshot);
  const current = serializeStoreRecords(
    schema,
    allRecords,
    "document",
    options
  );
  const isLoaded = (record: R) => {
    const type = schema.getType(record.typeName);
    return (
      type?.scope === "document" &&
      (options.lane === undefined || type.lane === options.lane)
    );
  };
  const incoming = Object.values(migrated.store).filter(isLoaded);
  const incomingIds = new Set(incoming.map((record) => record.id));
  const removedIds = Object.keys(current).filter((id) => !incomingIds.has(id));

  return { incoming, removedIds };
};

export const notifyStoreListeners = <R extends UnknownRecord>(
  listeners: Iterable<StoreListenerRegistration<R>>,
  schema: StoreSchema<R>,
  changes: RecordsDiff<R>,
  source: ChangeSource
) => {
  let firstError: Error | null = null;

  for (const { filters, onHistory } of [...listeners]) {
    if (filters.source !== "all" && filters.source !== source) {
      continue;
    }

    const scoped =
      filters.scope === "all"
        ? changes
        : filterStoreChangesByScope(schema, changes, filters.scope);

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
};
