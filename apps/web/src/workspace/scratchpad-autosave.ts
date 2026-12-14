import {
  incrementPerfCounter,
  PERF_COUNTERS,
  PERF_SPANS,
  recordPerfSpan,
} from "@punchpress/engine";

interface ScratchpadEditor {
  document: { serializeAsync: () => Promise<string> };
  history?: { readonly hasOpenStep: boolean };
  rasterStrokeRuntime?: { hasActiveSession: () => boolean };
  sessionStore?: { subscribe: (listener: () => void) => () => void };
  subscribeDocumentChange?: (listener: () => void) => () => void;
}

const getNow = () =>
  typeof performance === "undefined" ? Date.now() : performance.now();

const isEditorBusy = (editor: ScratchpadEditor) =>
  Boolean(
    editor.history?.hasOpenStep ||
    editor.rasterStrokeRuntime?.hasActiveSession()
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
          if (timed && isEditorBusy(editor)) {
            if (queuedRevision === writeRevision) {
              queuedRevision = savedRevision;
            }
            arm();
            return false;
          }

          const startedAt = getNow();
          incrementPerfCounter(PERF_COUNTERS.autosaveSerializeCount);
          const contents = await editor.document.serializeAsync();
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

  const flush = async () => {
    while (true) {
      await write();
      if (revision === savedRevision) {
        return;
      }
    }
  };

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
