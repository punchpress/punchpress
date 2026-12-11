import {
  incrementPerfCounter,
  PERF_COUNTERS,
  PERF_SPANS,
  recordPerfSpan,
} from "@punchpress/engine";

interface ScratchpadEditor {
  hasOpenHistoryStep?: boolean;
  rasterStrokeRuntime?: { hasActiveSession: () => boolean };
  serializeDocumentAsync: () => Promise<string>;
  sessionStore?: { subscribe: (listener: () => void) => () => void };
  subscribeDocumentChange?: (listener: () => void) => () => void;
}

const getNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

const isEditorBusy = (editor: ScratchpadEditor) =>
  Boolean(
    editor.hasOpenHistoryStep || editor.rasterStrokeRuntime?.hasActiveSession()
  );

export const createScratchpadAutosave = (
  editor: ScratchpadEditor,
  save: (contents: string) => Promise<unknown>,
  delayMs = 2000
) => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let pendingWrite = Promise.resolve();
  let latestWrite = pendingWrite;
  let revision = 0;
  let queuedRevision = 0;
  let savedRevision = 0;

  const write = ({ timed = false } = {}) => {
    clearTimeout(timeoutId);
    timeoutId = undefined;

    if (revision > queuedRevision) {
      const writeRevision = revision;
      queuedRevision = writeRevision;
      latestWrite = pendingWrite
        .then(async () => {
          // A timed write queued behind a slow save can start after a gesture
          // opened; hand it back to the timer instead of serializing now.
          if (timed && isEditorBusy(editor)) {
            if (queuedRevision === writeRevision) {
              queuedRevision = savedRevision;
            }
            arm();
            return false;
          }

          const startedAt = getNow();
          incrementPerfCounter(PERF_COUNTERS.autosaveSerializeCount);
          const contents = await editor.serializeDocumentAsync();
          const endedAt = getNow();

          recordPerfSpan({
            depth: 0,
            durationMs: endedAt - startedAt,
            endMs: endedAt,
            label: PERF_SPANS.autosaveSerializeRun,
            startMs: startedAt,
          });

          await save(contents);
          return true;
        })
        .then(
          (didSave) => {
            if (didSave) {
              savedRevision = writeRevision;
            }
          },
          (error) => {
            if (queuedRevision === writeRevision) {
              queuedRevision = savedRevision;
            }
            throw error;
          }
        );
      pendingWrite = latestWrite.catch(() => undefined);
    }

    return latestWrite;
  };

  // Explicit flushes chase edits made during a write; timed writes leave
  // them to the next debounce so a continuous gesture is not re-serialized
  // after every write.
  const flush = async () => {
    while (true) {
      await write();
      if (revision === savedRevision) {
        return;
      }
    }
  };

  // Serializing a large document takes long enough to stall a frame, so a
  // timed write waits until the open gesture commits.
  const arm = () => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      if (isEditorBusy(editor)) {
        arm();
        return;
      }

      write({ timed: true }).catch(console.error);
    }, delayMs);
  };

  const schedule = () => {
    revision += 1;
    arm();
  };

  const unsubscribe = editor.subscribeDocumentChange
    ? editor.subscribeDocumentChange(schedule)
    : (editor.sessionStore?.subscribe(schedule) ?? (() => undefined));

  return {
    flush,
    dispose: () => {
      unsubscribe();
      return flush();
    },
  };
};
