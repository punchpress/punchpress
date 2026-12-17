import {
  createEmptyRecordsDiff,
  areRecordsEqual as isEqual,
  type Store,
  type UnknownRecord,
} from "@punchpress/store";
import {
  applyObjectDiff,
  diffRecord,
  type NetworkDiff,
  type ObjectDiff,
  RecordOpType,
} from "./diff";
import type { ServerSentDataEvent } from "./protocol";

export const findPresenceTypeName = <R extends UnknownRecord>(
  store: Store<R>
): string | null =>
  Object.values(store.schema.types).find((type) => type.scope === "presence")
    ?.typeName ?? null;

export const clearPresenceFromStore = <R extends UnknownRecord>(
  store: Store<R>
) => {
  const presenceIds = Object.keys(store.serialize("presence"));

  if (presenceIds.length > 0) {
    store.mergeRemoteChanges(() => store.remove(presenceIds));
  }
};

export const applyNetworkDiffToStore = <R extends UnknownRecord>(
  store: Store<R>,
  diff: NetworkDiff<R>,
  { runCallbacks, strict = true }: { runCallbacks: boolean; strict?: boolean }
) => {
  const changes = createEmptyRecordsDiff<R>();
  let hasChanges = false;

  for (const [id, op] of Object.entries(diff)) {
    if (op[0] === RecordOpType.Put) {
      const existing = store.get(id);
      hasChanges = true;

      if (existing && !isEqual(existing, op[1])) {
        changes.updated[id] = [existing, op[1]];
      } else {
        changes.added[id] = op[1];
      }
    } else if (op[0] === RecordOpType.Patch) {
      const record = store.get(id);

      if (record) {
        hasChanges = true;
        changes.updated[id] = [record, applyObjectDiff(record, op[1])];
      }
    } else if (store.has(id)) {
      hasChanges = true;
      changes.removed[id] = store.get(id) as R;
    }
  }

  if (hasChanges) {
    store.applyDiff(changes, { runCallbacks, strict });
  }
  return changes;
};

export const applyBufferedPresenceToStore = <R extends UnknownRecord>(
  store: Store<R>,
  incomingDiffBuffer: ServerSentDataEvent<R>[],
  presenceType: string | null
) => {
  const presenceDiffs: NetworkDiff<R>[] = [];
  const presenceIds = new Set<string>();

  for (const event of incomingDiffBuffer) {
    if (event.type !== "patch") {
      continue;
    }

    const presenceDiff: NetworkDiff<R> = {};

    for (const [id, op] of Object.entries(event.diff)) {
      if (presenceIds.has(id) || isPresenceOp(store, presenceType, id, op)) {
        presenceIds.add(id);
        presenceDiff[id] = op;
        delete event.diff[id];
      }
    }

    if (Object.keys(presenceDiff).length > 0) {
      presenceDiffs.push(presenceDiff);
    }
  }

  if (presenceDiffs.length > 0) {
    store.mergeRemoteChanges(() => {
      for (const presenceDiff of presenceDiffs) {
        applyNetworkDiffToStore(store, presenceDiff, { runCallbacks: true });
      }
    });
  }
};

export const getPresenceOp = <R extends UnknownRecord>(
  lastPushed: R | null,
  next: R | null
):
  | [typeof RecordOpType.Patch, ObjectDiff]
  | [typeof RecordOpType.Put, R]
  | undefined => {
  if (!lastPushed && next) {
    return [RecordOpType.Put, next];
  }

  if (lastPushed && next) {
    const diff = diffRecord(lastPushed, next);
    return diff ? [RecordOpType.Patch, diff] : undefined;
  }

  return;
};

const isPresenceOp = <R extends UnknownRecord>(
  store: Store<R>,
  presenceType: string | null,
  id: string,
  op: NetworkDiff<R>[string]
) => {
  const typeName =
    op[0] === RecordOpType.Put ? op[1].typeName : store.get(id)?.typeName;
  return typeName !== undefined && typeName === presenceType;
};
