import type { RecordType, StoreSchema, UnknownRecord } from "@punchpress/store";
import {
  type NetworkDiff,
  type ObjectDiff,
  type RecordOp,
  RecordOpType,
  ValueOpType,
} from "./diff";
import type { PushRequest } from "./protocol";
import {
  applyAndDiffRecord,
  diffAndValidateRecord,
  validateRecord,
} from "./record-diff";
import type { RoomSession } from "./room-session";
import type { SyncLog } from "./socket-room-types";
import { SyncError, SyncErrorCloseEventReason } from "./sync-client-types";
import type {
  ActualChanges,
  MinimalDocStore,
  StagedChange,
  ValidateChanges,
} from "./sync-room-types";
import type { SyncStorageTransaction } from "./sync-storage";

export const stagePresenceChange = <R extends UnknownRecord>(
  presenceStore: MinimalDocStore<R>,
  presenceType: RecordType<R>,
  presenceId: string,
  presence: NonNullable<PushRequest<R>["presence"]>,
  schema: StoreSchema<R>
): StagedChange<R> | null => {
  const { typeName } = presenceType;
  const [type, value] = presence;

  if (type === RecordOpType.Put) {
    return stagePut(
      presenceStore,
      presenceId,
      { ...value, id: presenceId, typeName } as R,
      schema
    );
  }

  return stagePatch(
    presenceStore,
    presenceId,
    {
      ...value,
      id: [ValueOpType.Put, presenceId],
      typeName: [ValueOpType.Put, typeName],
    },
    schema
  );
};

export const stageDocumentDiff = <R extends UnknownRecord>(
  txn: SyncStorageTransaction<R>,
  session: RoomSession<R> | null,
  diff: NetworkDiff<R>,
  schema: StoreSchema<R>,
  documentTypes: Set<string>,
  log?: SyncLog
): StagedChange<R>[] => {
  const staged: StagedChange<R>[] = [];

  for (const [id, op] of Object.entries(diff)) {
    switch (op[0]) {
      case RecordOpType.Put: {
        const record = op[1];

        if (!documentTypes.has(record?.typeName) || record.id !== id) {
          throw new SyncError(
            "invalid record",
            SyncErrorCloseEventReason.INVALID_RECORD
          );
        }

        const prev = txn.get(id) ?? null;

        if (session && prev && prev.typeName !== record.typeName) {
          log?.warn?.("skipping put that changes typeName", id);
          continue;
        }

        const change = stagePut(txn, id, record, schema);

        if (change) {
          staged.push(change);
        }
        break;
      }
      case RecordOpType.Patch: {
        const change = stagePatch(txn, id, op[1], schema);

        if (change) {
          staged.push(change);
        }
        break;
      }
      case RecordOpType.Remove: {
        const prev = txn.get(id);

        if (prev) {
          staged.push({ id, next: null, prev, type: "delete" });
        }
        break;
      }
      default:
        throw new SyncError(
          "invalid record op",
          SyncErrorCloseEventReason.INVALID_RECORD
        );
    }
  }

  return staged;
};

export const checkStagedInvariants = <R extends UnknownRecord>(
  txn: SyncStorageTransaction<R>,
  staged: StagedChange<R>[],
  validateChanges?: ValidateChanges<R>,
  log?: SyncLog
): StagedChange<R>[] => {
  if (!validateChanges || staged.length === 0) {
    return staged;
  }

  const next = new Map(staged.map((change) => [change.id, change.next]));

  try {
    validateChanges(
      (id) => (next.has(id) ? (next.get(id) ?? undefined) : txn.get(id)),
      [...next.keys()],
      () => stagedValues(txn.values(), next)
    );
    return staged;
  } catch (error) {
    log?.warn?.("push failed validateChanges; discarding", error);
    return [];
  }
};

export const applyStagedChange = <R extends UnknownRecord>(
  storage: MinimalDocStore<R>,
  changes: ActualChanges<R>,
  change: StagedChange<R>
) => {
  changes.diffs ??= { diff: { deletes: [], puts: {} }, networkDiff: {} };
  const { diff, networkDiff } = changes.diffs;
  let op: RecordOp<R>;

  switch (change.type) {
    case "create":
      storage.set(change.id, change.next);
      op = [RecordOpType.Put, change.next];
      diff.puts[change.id] = change.next;
      break;
    case "update":
      storage.set(change.id, change.next);
      op = [RecordOpType.Patch, change.diff];
      diff.puts[change.id] = [change.prev, change.next];
      break;
    case "delete":
      storage.delete(change.id);
      op = [RecordOpType.Remove];
      diff.deletes.push(change.id);
      break;
  }

  networkDiff[change.id] = op;
};

export function* stagedValues<R extends UnknownRecord>(
  current: Iterable<R>,
  next: ReadonlyMap<string, R | null>
) {
  for (const record of current) {
    if (!next.has(record.id)) {
      yield record;
    }
  }

  for (const record of next.values()) {
    if (record) {
      yield record;
    }
  }
}

const stagePut = <R extends UnknownRecord>(
  storage: MinimalDocStore<R>,
  id: string,
  state: R,
  schema: StoreSchema<R>
): StagedChange<R> | null => {
  const doc = storage.get(id);

  if (doc) {
    const diff = diffAndValidateRecord(doc, state, getRecordType(schema, doc));
    return diff ? { diff, id, next: state, prev: doc, type: "update" } : null;
  }

  validateRecord(state, getRecordType(schema, state));
  return { id, next: state, prev: null, type: "create" };
};

const stagePatch = <R extends UnknownRecord>(
  storage: MinimalDocStore<R>,
  id: string,
  patch: ObjectDiff,
  schema: StoreSchema<R>
): StagedChange<R> | null => {
  const doc = storage.get(id);

  if (!doc) {
    return null;
  }

  const result = applyAndDiffRecord(doc, patch, getRecordType(schema, doc));
  return result
    ? { diff: result[0], id, next: result[1], prev: doc, type: "update" }
    : null;
};

const getRecordType = <R extends UnknownRecord>(
  schema: StoreSchema<R>,
  record: R
) => {
  const recordType = schema.getType(record?.typeName);

  if (!recordType) {
    throw new SyncError(
      "invalid record",
      SyncErrorCloseEventReason.INVALID_RECORD
    );
  }

  return recordType;
};
