import {
  areRecordsEqual,
  type ChangeSource,
  createEmptyRecordsDiff,
  filterRecordsDiff,
  isRecordsDiffEmpty,
  type RecordsDiff,
  type Store,
  squashRecordDiffsMutable,
  type UnknownRecord,
} from "@punchpress/store";
import { rebaseHistoryChange } from "./history-conflicts";
import {
  type HistoryEntry,
  replayRedoEntries,
  replayUndoEntries,
  trimUndoStack,
} from "./history-replay";

export type HistoryMode = "ignore" | "record" | "record-preserveRedoStack";

export interface HistoryEffect {
  redo: () => void;
  session?: boolean;
  undo: () => void;
}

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
  private pendingClearsRedo = false;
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

  rebaseChange(change: [R, R], hasLocalPush: boolean) {
    const { pending, redos, undos } = this;
    rebaseHistoryChange({ change, hasLocalPush, pending, redos, undos });
  }

  get canRedo() {
    return (
      !this.pendingClearsRedo &&
      this.redos.some((entry) => entry.type !== "stop")
    );
  }

  getAppliedEffects() {
    return this.undos.flatMap((entry) =>
      entry.type === "effect" && !entry.effect.session ? [entry.effect] : []
    );
  }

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

    this.undos = trimUndoStack(this.undos, this.limit);
    this.onChange();
    return changed;
  }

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
    this.pendingClearsRedo = false;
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
      this.pendingClearsRedo = true;
    }
  }

  private takePending(commit: boolean) {
    const pending = this.pending;
    for (const id in pending.updated) {
      const [from, to] = pending.updated[id];
      if (areRecordsEqual(from, to)) delete pending.updated[id];
    }
    if (commit && this.pendingClearsRedo && !isRecordsDiffEmpty(pending)) {
      this.redos = [];
    }
    this.pendingClearsRedo = false;
    this.pending = createEmptyRecordsDiff<R>();
    return pending;
  }

  private flushPending() {
    const pending = this.takePending(true);
    if (isRecordsDiffEmpty(pending)) {
      return;
    }

    this.undos.push({ diff: pending, type: "diff" });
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
        const pending = this.takePending(pushToRedo);
        replayUndoEntries({
          openMarks: this.openMarks,
          pending,
          pushToRedo,
          redos: this.redos,
          store: this.store,
          toMark,
          undos: this.undos,
        });
      } else {
        this.flushPending();
        replayRedoEntries({
          redos: this.redos,
          store: this.store,
          undos: this.undos,
        });
      }
    } finally {
      this.isReplaying = false;
      this.mode = previousMode;
      this.onChange();
    }
  }
}
