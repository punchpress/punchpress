import {
  areRecordsEqual,
  createEmptyRecordsDiff,
  type RecordsDiff,
  type Store,
  type UnknownRecord,
} from "@punchpress/store";
import type { HistoryEntry } from "./history-replay";

export const prepareReplay = <R extends UnknownRecord>(
  store: Store<R>,
  pending: RecordsDiff<R>,
  diff: RecordsDiff<R>
) => {
  const result = createEmptyRecordsDiff<R>();
  const getCurrent = (id: string) =>
    pending.removed[id]
      ? undefined
      : (pending.updated[id]?.[1] ?? pending.added[id] ?? store.get(id));
  for (const [id, record] of Object.entries(diff.added)) {
    if (!getCurrent(id)) result.added[id] = record;
  }
  for (const id of Object.keys(diff.removed)) {
    const current = getCurrent(id);
    if (current) result.removed[id] = current;
  }
  for (const [id, [from, to]] of Object.entries(diff.updated)) {
    const current = getCurrent(id);
    if (!current) continue;
    const next = replayValue(from, to, current) as R;
    if (!areRecordsEqual(current, next)) result.updated[id] = [current, next];
  }
  return result;
};

export const rebaseHistoryChange = <R extends UnknownRecord>({
  change: [from, to],
  hasLocalPush,
  pending,
  redos,
  undos,
}: {
  change: [R, R];
  hasLocalPush: boolean;
  pending: RecordsDiff<R>;
  redos: HistoryEntry<R>[];
  undos: HistoryEntry<R>[];
}) => {
  if (areRecordsEqual(from, to)) return;
  const id = from.id;
  const rewrite = (diff: RecordsDiff<R>) => {
    const pair = diff.updated[id];
    if (!pair) return;
    diff.updated[id] = [
      replayValue(from, to, pair[0], "rebase") as R,
      replayValue(from, to, pair[1], "rebase") as R,
    ];
  };
  for (const entry of redos) {
    if (entry.type === "diff") rewrite(entry.diff);
  }

  const chain: RecordsDiff<R>[] = [];
  let collecting = hasLocalPush;
  for (let index = undos.length; index >= 0; index--) {
    const entry = undos[index];
    const diff =
      index === undos.length
        ? pending
        : entry?.type === "diff"
          ? entry.diff
          : null;
    if (!diff) continue;
    if (diff.added[id] || diff.removed[id]) break;
    const pair = diff.updated[id];
    if (!pair) continue;
    if (collecting) {
      chain.push(diff);
      if (areRecordsEqual(pair[0], from)) collecting = false;
    } else {
      rewrite(diff);
    }
  }
  if (collecting) return;
  let before = to;
  for (const diff of chain.reverse()) {
    const [start, end] = diff.updated[id]!;
    const after = replayValue(start, end, before, "rebase") as R;
    diff.updated[id] = [before, after];
    before = after;
  }
};

const replayValue = (
  from: unknown,
  to: unknown,
  current: unknown,
  mode: "replay" | "rebase" = "replay"
): unknown => {
  if (areRecordsEqual(from, current)) return to;
  if (areRecordsEqual(from, to)) return current;
  if (!isObject(from) || !isObject(to) || !isObject(current))
    return mode === "rebase" ? to : current;
  if (current.type !== from.type) return current;
  if (from.type !== to.type) return to;

  const result = { ...current };
  for (const key of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (key === "__proto__") continue;
    const next = replayValue(from[key], to[key], current[key], mode);
    if (next === undefined) delete result[key];
    else result[key] = next;
  }
  return result;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
