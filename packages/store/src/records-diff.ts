import type { UnknownRecord } from "./record-type";

// Mirrors tldraw `packages/store/src/lib/RecordsDiff.ts`.
export interface RecordsDiff<R extends UnknownRecord> {
  added: Record<string, R>;
  removed: Record<string, R>;
  updated: Record<string, [from: R, to: R]>;
}

export const createEmptyRecordsDiff = <
  R extends UnknownRecord,
>(): RecordsDiff<R> => ({ added: {}, removed: {}, updated: {} });

export const reverseRecordsDiff = <R extends UnknownRecord>(
  diff: RecordsDiff<R>
): RecordsDiff<R> => {
  const result: RecordsDiff<R> = {
    added: { ...diff.removed },
    removed: { ...diff.added },
    updated: {},
  };

  for (const [from, to] of Object.values(diff.updated)) {
    result.updated[from.id] = [to, from];
  }

  return result;
};

export const hasAnyKey = (value: object) => {
  // oxlint-disable-next-line no-unreachable-loop -- intentional O(1) non-empty object check without allocating keys
  for (const _key in value) {
    return true;
  }

  return false;
};

export const isRecordsDiffEmpty = <R extends UnknownRecord>(
  diff: RecordsDiff<R>
) => {
  return !(
    hasAnyKey(diff.added) ||
    hasAnyKey(diff.updated) ||
    hasAnyKey(diff.removed)
  );
};

export const squashRecordDiffs = <R extends UnknownRecord>(
  diffs: RecordsDiff<R>[]
) => {
  const result = createEmptyRecordsDiff<R>();
  squashRecordDiffsMutable(result, diffs);
  return result;
};

export const squashRecordDiffsMutable = <R extends UnknownRecord>(
  target: RecordsDiff<R>,
  diffs: RecordsDiff<R>[]
) => {
  for (const diff of diffs) {
    for (const id in diff.added) {
      const value = diff.added[id];
      const original = target.removed[id];

      if (original) {
        delete target.removed[id];

        if (original !== value) {
          target.updated[id] = [original, value];
        }
      } else {
        target.added[id] = value;
      }
    }

    for (const id in diff.updated) {
      const to = diff.updated[id][1];

      if (target.added[id]) {
        target.added[id] = to;
        delete target.updated[id];
        delete target.removed[id];
        continue;
      }

      const from = target.updated[id]?.[0] ?? diff.updated[id][0];

      // A change and its reversal (rollback, drag out and back) cancel.
      if (from === to) {
        delete target.updated[id];
      } else {
        target.updated[id] = [from, to];
      }

      delete target.removed[id];
    }

    for (const id in diff.removed) {
      if (target.added[id]) {
        delete target.added[id];
      } else if (target.updated[id]) {
        target.removed[id] = target.updated[id][0];
        delete target.updated[id];
      } else {
        target.removed[id] = diff.removed[id];
      }
    }
  }
};

export const filterRecordsDiff = <R extends UnknownRecord>(
  diff: RecordsDiff<R>,
  keep: (record: R) => boolean
): RecordsDiff<R> => {
  const result = createEmptyRecordsDiff<R>();

  for (const id in diff.added) {
    if (keep(diff.added[id])) {
      result.added[id] = diff.added[id];
    }
  }

  for (const id in diff.updated) {
    if (keep(diff.updated[id][1])) {
      result.updated[id] = diff.updated[id];
    }
  }

  for (const id in diff.removed) {
    if (keep(diff.removed[id])) {
      result.removed[id] = diff.removed[id];
    }
  }

  return result;
};
