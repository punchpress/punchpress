import { afterEach, expect, jest, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import { createScratchpadAutosave } from "../../../src/workspace/scratchpad-autosave";

const flushMicrotasks = async () => {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
};

const advanceTimers = async (ms: number) => {
  jest.advanceTimersByTime(ms);
  await flushMicrotasks();
};

afterEach(() => {
  jest.useRealTimers();
});

const createEditor = () => {
  let contents = "initial";
  const listeners = new Set<() => void>();

  return {
    editor: {
      document: {
        serializeAsync: async () => contents,
      },
      sessionStore: {
        subscribe: (listener: () => void) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      },
    },
    edit: (nextContents: string) => {
      contents = nextContents;
      for (const listener of listeners) {
        listener();
      }
    },
    listenerCount: () => listeners.size,
  };
};

test("flushing a pending Scratchpad edit writes the latest content once", async () => {
  jest.useFakeTimers();
  const { editor, edit } = createEditor();
  const saved: string[] = [];
  const autosave = createScratchpadAutosave(
    editor,
    (contents) => {
      saved.push(contents);
      return Promise.resolve();
    },
    20
  );

  edit("first");
  edit("latest");
  await autosave.flush();
  await advanceTimers(40);

  expect(saved).toEqual(["latest"]);
  autosave.dispose();
});

test("flush waits for async serialization and saves edits made during it", async () => {
  const { editor, edit } = createEditor();
  const saved: string[] = [];
  let releaseSerialization!: () => void;
  const serializationBlocked = new Promise<void>((resolve) => {
    releaseSerialization = resolve;
  });
  let serializationStarted!: () => void;
  const started = new Promise<void>((resolve) => {
    serializationStarted = resolve;
  });
  let serializations = 0;
  const serialize = editor.document.serializeAsync;
  editor.document.serializeAsync = async () => {
    serializations += 1;
    const snapshot = await serialize();
    if (serializations === 1) {
      serializationStarted();
      await serializationBlocked;
    }
    return snapshot;
  };
  const autosave = createScratchpadAutosave(editor, (contents) => {
    saved.push(contents);
    return Promise.resolve();
  });

  edit("first");
  const flushing = autosave.flush();
  await started;
  edit("latest");
  releaseSerialization();
  await flushing;

  expect(saved).toEqual(["first", "latest"]);
  await autosave.dispose();
});

test("disposing with a pending timer flushes and removes the editor subscription", async () => {
  jest.useFakeTimers();
  const { editor, edit, listenerCount } = createEditor();
  const saved: string[] = [];
  const autosave = createScratchpadAutosave(
    editor,
    (contents) => {
      saved.push(contents);
      return Promise.resolve();
    },
    20
  );

  edit("latest");
  await autosave.dispose();
  edit("after-dispose");
  await advanceTimers(40);

  expect(saved).toEqual(["latest"]);
  expect(listenerCount()).toBe(0);
});

test("a newer Scratchpad write waits for an earlier write", async () => {
  const { editor, edit } = createEditor();
  const saved: string[] = [];
  let finishFirstWrite: (() => void) | undefined;
  let finishLatestWrite: (() => void) | undefined;
  let signalFirstWriteStarted!: () => void;
  const firstWriteStarted = new Promise<void>((resolve) => {
    signalFirstWriteStarted = resolve;
  });
  let signalLatestWriteStarted!: () => void;
  const latestWriteStarted = new Promise<void>((resolve) => {
    signalLatestWriteStarted = resolve;
  });
  const autosave = createScratchpadAutosave(editor, (contents) => {
    if (contents === "first") {
      return new Promise<void>((resolve) => {
        finishFirstWrite = () => {
          saved.push(contents);
          resolve();
        };
        signalFirstWriteStarted();
      });
    }

    return new Promise<void>((resolve) => {
      finishLatestWrite = () => {
        saved.push(contents);
        resolve();
      };
      signalLatestWriteStarted();
    });
  });

  edit("first");
  const firstWrite = autosave.flush();
  let firstWriteSettled = false;
  firstWrite.then(() => {
    firstWriteSettled = true;
  });
  await firstWriteStarted;
  edit("latest");
  const latestWrite = autosave.flush();

  expect(saved).toEqual([]);
  finishFirstWrite?.();
  await latestWriteStarted;
  expect(firstWriteSettled).toBe(false);
  expect(finishLatestWrite).toBeDefined();
  finishLatestWrite?.();
  await firstWrite;
  expect(saved).toEqual(["first", "latest"]);
  await latestWrite;
  expect(saved).toEqual(["first", "latest"]);
  await autosave.dispose();
});

test("a failed flush is reported so a tab switch can stay on Scratchpad", async () => {
  const { editor, edit } = createEditor();
  let attempts = 0;
  const autosave = createScratchpadAutosave(editor, () => {
    attempts += 1;
    return attempts === 1
      ? Promise.reject(new Error("storage unavailable"))
      : Promise.resolve();
  });

  edit("latest");
  await expect(autosave.flush()).rejects.toThrow("storage unavailable");
  await autosave.dispose();
  expect(attempts).toBe(2);
});

test("continuous edits after a timed write wait for the next quiet period", async () => {
  jest.useFakeTimers();
  const { editor, edit } = createEditor();
  const saved: string[] = [];
  const firstWriteStarted = Promise.withResolvers<void>();
  const releaseFirstWrite = Promise.withResolvers<void>();
  const autosave = createScratchpadAutosave(
    editor,
    async (contents) => {
      if (contents === "first") {
        firstWriteStarted.resolve();
        await releaseFirstWrite.promise;
      }
      saved.push(contents);
    },
    20
  );

  edit("first");
  await advanceTimers(20);
  await firstWriteStarted.promise;
  releaseFirstWrite.resolve();
  await flushMicrotasks();

  for (let index = 0; index < 20; index += 1) {
    edit(`edit-${index}`);
    await advanceTimers(4);
  }

  expect(saved).toEqual(["first"]);
  await advanceTimers(20);
  expect(saved).toEqual(["first", "edit-19"]);
  await autosave.dispose();
});

test("a timed write waits for an open gesture to commit", async () => {
  jest.useFakeTimers();
  const { editor, edit } = createEditor();
  const gestureEditor = { ...editor, history: { hasOpenStep: true } };
  const saved: string[] = [];
  const autosave = createScratchpadAutosave(
    gestureEditor,
    (contents) => {
      saved.push(contents);
      return Promise.resolve();
    },
    10
  );

  edit("during gesture");
  await advanceTimers(40);
  expect(saved).toEqual([]);

  gestureEditor.history.hasOpenStep = false;
  await advanceTimers(20);
  expect(saved).toEqual(["during gesture"]);
  await autosave.dispose();
});

test("a timed write queued behind a slow save waits for a gesture that opened meanwhile", async () => {
  jest.useFakeTimers();
  const { editor, edit } = createEditor();
  const serialize = editor.document.serializeAsync;
  const serialized: string[] = [];
  const gestureEditor = {
    ...editor,
    document: {
      serializeAsync: async () => {
        const contents = await serialize();
        serialized.push(contents);
        return contents;
      },
    },
    history: { hasOpenStep: false },
  };
  const saved: string[] = [];
  const firstSaveStarted = Promise.withResolvers<void>();
  const firstSaveBlocked = Promise.withResolvers<void>();
  const autosave = createScratchpadAutosave(
    gestureEditor,
    async (contents) => {
      if (contents === "first") {
        firstSaveStarted.resolve();
        await firstSaveBlocked.promise;
      }
      saved.push(contents);
    },
    10
  );

  edit("first");
  await advanceTimers(10);
  await firstSaveStarted.promise;
  edit("second");
  await advanceTimers(10);

  gestureEditor.history.hasOpenStep = true;
  firstSaveBlocked.resolve();
  await advanceTimers(40);
  expect(serialized).toEqual(["first"]);

  gestureEditor.history.hasOpenStep = false;
  await advanceTimers(20);
  expect(serialized).toEqual(["first", "second"]);
  expect(saved).toEqual(["first", "second"]);
  await autosave.dispose();
});

test("non-document session changes (hover, selection, tool switch, viewport) do not schedule autosave", async () => {
  jest.useFakeTimers();
  const editor = new Editor();
  editor.nodes.insert([
    {
      background: "#ffffff",
      height: 400,
      id: "frame-1",
      locked: false,
      name: "Frame 1",
      parentId: "root",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      type: "artboard",
      visible: true,
      width: 400,
    },
  ]);

  let serializeCount = 0;
  const originalSerialize = editor.document.serializeAsync.bind(editor);
  editor.document.serializeAsync = () => {
    serializeCount += 1;
    return originalSerialize();
  };

  const saved: string[] = [];
  const autosave = createScratchpadAutosave(
    editor,
    (contents) => {
      saved.push(contents);
      return Promise.resolve();
    },
    15
  );

  editor.selection.setHoveredNode("frame-1");
  editor.selection.select("frame-1");
  editor.tools.setActive("brush");
  editor.selection.setSnapGuides([{ axis: "x", from: 0, to: 100, value: 50 }]);
  editor.viewport.set({ x: 120, y: 80, zoom: 1.5 });
  editor.selection.setHoveredNode(null);

  await advanceTimers(50);

  expect(serializeCount).toBe(0);
  expect(saved).toEqual([]);
  await autosave.dispose();
});

test("document edits on a real Editor still trigger scratchpad autosave", async () => {
  jest.useFakeTimers();
  const editor = new Editor();
  const saved: string[] = [];
  const autosave = createScratchpadAutosave(
    editor,
    (contents) => {
      saved.push(contents);
      return Promise.resolve();
    },
    15
  );

  editor.nodes.addEmptyLayer();
  await advanceTimers(20);

  expect(saved.length).toBe(1);
  await autosave.dispose();
});

test("an active raster stroke defers timed autosave even when history step is not open", async () => {
  jest.useFakeTimers();
  const { editor, edit } = createEditor();
  let strokeActive = true;
  const strokeEditor = {
    ...editor,
    hasOpenHistoryStep: false,
    rasterStrokeRuntime: {
      hasActiveSession: () => strokeActive,
    },
  };
  const saved: string[] = [];
  const autosave = createScratchpadAutosave(
    strokeEditor,
    (contents) => {
      saved.push(contents);
      return Promise.resolve();
    },
    10
  );

  edit("during-stroke");
  await advanceTimers(40);
  expect(saved).toEqual([]);

  strokeActive = false;
  await advanceTimers(20);
  expect(saved).toEqual(["during-stroke"]);
  await autosave.dispose();
});
