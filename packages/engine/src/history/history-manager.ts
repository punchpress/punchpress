import {
  type ChangeSource,
  createEmptyRecordsDiff,
  filterRecordsDiff,
  isRecordsDiffEmpty,
  type RecordsDiff,
  reverseRecordsDiff,
  type Store,
  squashRecordDiffsMutable,
  type UnknownRecord,
} from "@punchpress/store";

// Mirrors tldraw `editor/managers/HistoryManager/HistoryManager.ts`: a store
// history interceptor squashes user changes into a pending diff, `stop`
// entries mark undo boundaries, and undo/redo replay reversed diffs.
// Punch Press differences: `effect` entries carry raster pixel side effects
// that live outside the record store, open marks track gestures, and only
// writes inside `run`/`batch` or an open mark are recorded (tldraw records
// every user write), which keeps setup and internal writes out of undo.

export type HistoryMode = "ignore" | "record" | "record-preserveRedoStack";

export interface HistoryEffect {
  redo: () => void;
  // Undoable but not document state (Pixel Selection): never makes the
  // document dirty.
  session?: boolean;
  undo: () => void;
}

type HistoryEntry<R extends UnknownRecord> =
  | { diff: RecordsDiff<R>; type: "diff" }
  | { effect: HistoryEffect; type: "effect" }
  | { id: string; type: "stop" };

const DEFAULT_LIMIT = 100;

export class HistoryManager<R extends UnknownRecord> {
  readonly dispose: () => void;
  private batchDepth = 0;
  private isReplaying = false;
  private readonly limit: number;
  private mode: HistoryMode = "record";
  private nextMarkId = 0;
  private readonly onChange: () => void;
  private readonly openMarks = new Set<string>();
  private pending = createEmptyRecordsDiff<R>();
  private redos: HistoryEntry<R>[] = [];
  private readonly shouldRecord: (record: R) => boolean;
  private readonly store: Store<R>;
  private undos: HistoryEntry<R>[] = [];

  constructor({
    limit = DEFAULT_LIMIT,
    onChange = () => undefined,
    shouldRecord = () => true,
    store,
  }: {
    limit?: number;
    onChange?: () => void;
    shouldRecord?: (record: R) => boolean;
    store: Store<R>;
  }) {
    this.limit = limit;
    this.onChange = onChange;
    this.shouldRecord = shouldRecord;
    this.store = store;
    this.dispose = store.addHistoryInterceptor((entry, source) =>
      this.intercept(entry.changes, source)
    );
  }

  get canRedo() {
    return this.redos.some((entry) => entry.type !== "stop");
  }

  // Effects currently applied, oldest first. Effect-only steps (raster
  // pixels) change the document without a record diff.
  getAppliedEffects() {
    return this.undos.flatMap((entry) =>
      entry.type === "effect" && !entry.effect.session ? [entry.effect] : []
    );
  }

  // Every record version an undo or redo can restore.
  *getRecordedRecords(): Generator<R> {
    for (const diff of [
      this.pending,
      ...[...this.undos, ...this.redos].flatMap((entry) =>
        entry.type === "diff" ? [entry.diff] : []
      ),
    ]) {
      yield* Object.values(diff.added);
      yield* Object.values(diff.removed);

      for (const [from, to] of Object.values(diff.updated)) {
        yield from;
        yield to;
      }
    }
  }

  // Undo steps on the stack (tldraw `getNumUndos`): each stop opens one.
  getNumUndos() {
    return this.undos.filter((entry) => entry.type === "stop").length;
  }

  get canUndo() {
    return (
      !isRecordsDiffEmpty(this.pending) ||
      this.undos.some((entry) => entry.type !== "stop")
    );
  }

  get hasOpenMark() {
    return this.openMarks.size > 0;
  }

  // tldraw `HistoryManager.batch`: runs `fn` in one store transaction with
  // the given recording mode. An outer `ignore` wins over inner modes.
  batch<T>(fn: () => T, mode?: HistoryMode): T {
    const previous = this.mode;

    if (previous !== "ignore" && mode) {
      this.mode = mode;
    }

    this.batchDepth += 1;

    try {
      return this.store.atomic(fn);
    } finally {
      this.batchDepth -= 1;
      this.mode = previous;
    }
  }

  // One undo step per call unless a gesture holds an open mark, matching the
  // command-per-step behavior Punch Press had before per-diff history.
  run<T>(fn: () => T, mode: HistoryMode = "record"): T {
    if (this.isReplaying || this.hasOpenMark || mode === "ignore") {
      return this.batch(fn, mode);
    }

    const mark = this.mark("run");

    try {
      return this.batch(fn, mode);
    } finally {
      this.commit(mark);
    }
  }

  mark(name = "mark") {
    const id = `${name}:${this.nextMarkId++}`;
    this.flushPending();
    this.undos.push({ id, type: "stop" });
    this.openMarks.add(id);
    return id;
  }

  // Ends a gesture. A mark that recorded nothing leaves no undo step.
  commit(markId: string | null, effect: HistoryEffect | null = null) {
    if (!(markId && this.openMarks.delete(markId))) {
      return false;
    }

    this.flushPending();

    if (effect) {
      this.undos.push({ effect, type: "effect" });
      this.redos = [];
    }

    const top = this.undos.at(-1);
    const changed = top?.type !== "stop";

    if (top?.type === "stop" && top.id === markId) {
      this.undos.pop();
    }

    this.trim();
    this.onChange();
    return changed;
  }

  // tldraw `bailToMark`: reverts everything since the mark without making it
  // redoable.
  bailToMark(markId: string | null) {
    if (!(markId && this.openMarks.delete(markId))) {
      return false;
    }

    this.replay("undo", { pushToRedo: false, toMark: markId });
    return true;
  }

  undo() {
    if (!this.canUndo) {
      return false;
    }

    this.openMarks.clear();
    this.replay("undo", { pushToRedo: true });
    return true;
  }

  redo() {
    if (!this.canRedo) {
      return false;
    }

    this.openMarks.clear();
    this.replay("redo", { pushToRedo: true });
    return true;
  }

  clear() {
    this.openMarks.clear();
    this.pending = createEmptyRecordsDiff<R>();
    this.redos = [];
    this.undos = [];
    this.onChange();
  }

  private intercept(changes: RecordsDiff<R>, source: ChangeSource) {
    if (
      source !== "user" ||
      this.isReplaying ||
      this.mode === "ignore" ||
      !(this.batchDepth > 0 || this.hasOpenMark)
    ) {
      return;
    }

    const recorded = filterRecordsDiff(changes, this.shouldRecord);

    if (isRecordsDiffEmpty(recorded)) {
      return;
    }

    squashRecordDiffsMutable(this.pending, [recorded]);

    if (this.mode === "record" && this.redos.length > 0) {
      this.redos = [];
    }
  }

  private flushPending() {
    if (isRecordsDiffEmpty(this.pending)) {
      return;
    }

    this.undos.push({ diff: this.pending, type: "diff" });
    this.pending = createEmptyRecordsDiff<R>();
  }

  private replay(
    direction: "redo" | "undo",
    { pushToRedo, toMark }: { pushToRedo: boolean; toMark?: string }
  ) {
    const previousMode = this.mode;
    this.mode = "ignore";
    this.isReplaying = true;

    try {
      if (direction === "undo") {
        this.replayUndo(pushToRedo, toMark);
      } else {
        this.replayRedo();
      }
    } finally {
      this.isReplaying = false;
      this.mode = previousMode;
      this.onChange();
    }
  }

  private replayUndo(pushToRedo: boolean, toMark?: string) {
    const pending = this.pending;
    this.pending = createEmptyRecordsDiff<R>();
    const toApply = reverseRecordsDiff(pending);

    if (pushToRedo && !isRecordsDiffEmpty(pending)) {
      this.redos.push({ diff: pending, type: "diff" });
    }

    if (isRecordsDiffEmpty(pending)) {
      while (this.undos.at(-1)?.type === "stop") {
        const stop = this.undos.pop() as HistoryEntry<R> & { type: "stop" };
        this.openMarks.delete(stop.id);

        if (pushToRedo) {
          this.redos.push(stop);
        }

        if (stop.id === toMark) {
          this.applyDiff(toApply);
          return;
        }
      }
    }

    while (this.undos.length > 0) {
      const entry = this.undos.pop() as HistoryEntry<R>;

      if (pushToRedo) {
        this.redos.push(entry);
      }

      if (entry.type === "diff") {
        squashRecordDiffsMutable(toApply, [reverseRecordsDiff(entry.diff)]);
        continue;
      }

      if (entry.type === "effect") {
        this.applyDiff(toApply);
        entry.effect.undo();
        continue;
      }

      // Marks nested inside the one being reverted close with it.
      this.openMarks.delete(entry.id);

      if (!toMark || entry.id === toMark) {
        break;
      }
    }

    this.applyDiff(toApply);
  }

  private replayRedo() {
    this.flushPending();

    while (this.redos.at(-1)?.type === "stop") {
      this.undos.push(this.redos.pop() as HistoryEntry<R>);
    }

    const toApply = createEmptyRecordsDiff<R>();

    while (this.redos.length > 0) {
      const entry = this.redos.pop() as HistoryEntry<R>;
      this.undos.push(entry);

      if (entry.type === "stop") {
        break;
      }

      if (entry.type === "diff") {
        squashRecordDiffsMutable(toApply, [entry.diff]);
        continue;
      }

      this.applyDiff(toApply);
      entry.effect.redo();
    }

    this.applyDiff(toApply);
  }

  // Applies and empties `diff` in place so effects interleave in order.
  private applyDiff(diff: RecordsDiff<R>) {
    if (isRecordsDiffEmpty(diff)) {
      return;
    }

    this.store.applyDiff({
      added: { ...diff.added },
      removed: { ...diff.removed },
      updated: { ...diff.updated },
    });

    for (const key of ["added", "removed", "updated"] as const) {
      for (const id of Object.keys(diff[key])) {
        delete diff[key][id];
      }
    }
  }

  private trim() {
    let stops = 0;

    for (let index = this.undos.length - 1; index >= 0; index -= 1) {
      if (this.undos[index].type !== "stop") {
        continue;
      }

      stops += 1;

      if (stops === this.limit) {
        this.undos = this.undos.slice(index);
        return;
      }
    }
  }
}
