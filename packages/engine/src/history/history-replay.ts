import {
  createEmptyRecordsDiff,
  isRecordsDiffEmpty,
  type RecordsDiff,
  reverseRecordsDiff,
  type Store,
  squashRecordDiffsMutable,
  type UnknownRecord,
} from "@punchpress/store";
import { prepareReplay } from "./history-conflicts";
import type { HistoryEffect } from "./history-manager";

export type HistoryEntry<R extends UnknownRecord> =
  | { diff: RecordsDiff<R>; type: "diff" }
  | { effect: HistoryEffect; type: "effect" }
  | { id: string; type: "stop" };

const applyHistoryDiff = <R extends UnknownRecord>(
  store: Store<R>,
  diff: RecordsDiff<R>
) => {
  if (isRecordsDiffEmpty(diff)) {
    return;
  }

  store.applyDiff({
    added: { ...diff.added },
    removed: { ...diff.removed },
    updated: { ...diff.updated },
  });

  for (const key of ["added", "removed", "updated"] as const) {
    for (const id of Object.keys(diff[key])) {
      delete diff[key][id];
    }
  }
};

export const replayUndoEntries = <R extends UnknownRecord>({
  openMarks,
  pending,
  pushToRedo,
  redos,
  store,
  toMark,
  undos,
}: {
  openMarks: Set<string>;
  pending: RecordsDiff<R>;
  pushToRedo: boolean;
  redos: HistoryEntry<R>[];
  store: Store<R>;
  toMark?: string;
  undos: HistoryEntry<R>[];
}) => {
  const toApply = createEmptyRecordsDiff<R>();
  const stage = (diff: RecordsDiff<R>) => {
    const actual = prepareReplay(store, toApply, reverseRecordsDiff(diff));
    if (pushToRedo)
      redos.push({ diff: reverseRecordsDiff(actual), type: "diff" });
    squashRecordDiffsMutable(toApply, [actual]);
  };
  if (!isRecordsDiffEmpty(pending)) stage(pending);

  if (isRecordsDiffEmpty(pending)) {
    while (undos.at(-1)?.type === "stop") {
      const stop = undos.pop() as HistoryEntry<R> & { type: "stop" };
      openMarks.delete(stop.id);

      if (pushToRedo) {
        redos.push(stop);
      }

      if (stop.id === toMark) {
        applyHistoryDiff(store, toApply);
        return;
      }
    }
  }

  while (undos.length > 0) {
    const entry = undos.pop() as HistoryEntry<R>;

    if (entry.type === "diff") {
      stage(entry.diff);
      continue;
    }
    if (pushToRedo) redos.push(entry);

    if (entry.type === "effect") {
      applyHistoryDiff(store, toApply);
      entry.effect.undo();
      continue;
    }

    openMarks.delete(entry.id);

    if (!toMark || entry.id === toMark) {
      break;
    }
  }

  applyHistoryDiff(store, toApply);
};

export const replayRedoEntries = <R extends UnknownRecord>({
  redos,
  store,
  undos,
}: {
  redos: HistoryEntry<R>[];
  store: Store<R>;
  undos: HistoryEntry<R>[];
}) => {
  while (redos.at(-1)?.type === "stop") {
    undos.push(redos.pop() as HistoryEntry<R>);
  }

  const toApply = createEmptyRecordsDiff<R>();

  while (redos.length > 0) {
    const entry = redos.at(-1)!;
    if (entry.type === "stop") break;
    redos.pop();
    if (entry.type === "diff") {
      const actual = prepareReplay(store, toApply, entry.diff);
      undos.push({ diff: actual, type: "diff" });
      squashRecordDiffsMutable(toApply, [actual]);
      continue;
    }
    undos.push(entry);

    applyHistoryDiff(store, toApply);
    entry.effect.redo();
  }

  applyHistoryDiff(store, toApply);
};

export const trimUndoStack = <R extends UnknownRecord>(
  undos: HistoryEntry<R>[],
  limit: number
): HistoryEntry<R>[] => {
  let stops = 0;

  for (let index = undos.length - 1; index >= 0; index -= 1) {
    if (undos[index].type !== "stop") {
      continue;
    }

    stops += 1;

    if (stops === limit) {
      return undos.slice(index);
    }
  }

  return undos;
};
