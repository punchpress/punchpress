import { afterEach, describe, expect, jest, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import { createPunchSchema } from "@punchpress/punch-schema";
import { createMigrationSequence, Store } from "@punchpress/store";
import {
  InMemorySocketPair,
  SocketRoom,
  SyncClient,
} from "@punchpress/sync-core";

const MAX_WIDTH = 1000;
const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  jest.useRealTimers();
});

const createRoom = () => {
  const seed = new Editor();
  const room = new SocketRoom({
    initialSnapshot: seed.store.getStoreSnapshot("document"),
    schema: seed.store.schema,
    validateChanges: (get, ids) => {
      for (const id of ids) {
        if (
          (get(id) as { width?: number } | undefined)?.width ===
          MAX_WIDTH + 1
        ) {
          throw new Error("width over the room limit");
        }
      }
    },
  });
  cleanups.push(() => room.close());
  return room;
};

const waitForStoreCondition = (
  store: { listen: (listener: () => void) => () => void },
  predicate: () => boolean
) => {
  if (predicate()) {
    return Promise.resolve();
  }

  const deferred = Promise.withResolvers<void>();
  const unsubscribe = store.listen(() => {
    if (predicate()) {
      unsubscribe();
      deferred.resolve();
    }
  });
  return deferred.promise;
};

const connect = (
  room: SocketRoom<any>,
  store: Store<any>,
  sessionId: string
) => {
  const pair = new InMemorySocketPair(room, sessionId);
  const errors: string[] = [];
  const ready = Promise.withResolvers<void>();
  const firstError = Promise.withResolvers<string>();
  const client = new SyncClient({
    onLoad: () => ready.resolve(),
    onSyncError: (reason) => {
      errors.push(reason);
      firstError.resolve(reason);
    },
    socket: pair.clientSocket,
    store,
  });
  pair.connect();
  cleanups.push(() => client.close());
  return {
    client,
    errors,
    firstError: firstError.promise,
    ready: ready.promise,
  };
};

const connectEditor = (room: SocketRoom<any>, sessionId: string) => {
  const editor = new Editor();
  const { client, ready } = connect(room, editor.store, sessionId);
  return { client, editor, ready };
};

const addShape = (editor: Editor, x: number) => {
  editor.nodes.addShape({ x, y: 300 }, "ellipse");
  return editor.selection.id as string;
};

const roomNode = (room: SocketRoom<any>, id: string) =>
  room.getCurrentSnapshot().documents.find((doc) => doc.state.id === id)
    ?.state as { width: number } | undefined;

describe("sync room convergence", () => {
  test("two editors converge through one room and keep their own undo", async () => {
    const room = createRoom();
    const a = connectEditor(room, "a");
    const b = connectEditor(room, "b");
    await Promise.all([a.ready, b.ready]);

    const nodeA = addShape(a.editor, 400);
    await waitForStoreCondition(
      b.editor.store,
      () => !!b.editor.nodes.get(nodeA)
    );
    expect(b.editor.nodes.get(nodeA).type).toBe("shape");

    const nodeB = addShape(b.editor, 900);
    await waitForStoreCondition(
      a.editor.store,
      () => !!a.editor.nodes.get(nodeB)
    );

    a.editor.nodes.update(nodeA, { width: 222 });
    b.editor.nodes.update(nodeB, { width: 333 });
    await Promise.all([
      waitForStoreCondition(
        a.editor.store,
        () => a.editor.nodes.get(nodeB)?.width === 333
      ),
      waitForStoreCondition(
        b.editor.store,
        () => b.editor.nodes.get(nodeA)?.width === 222
      ),
    ]);
    await Promise.all([a.client.flush(), b.client.flush()]);

    for (const editor of [a.editor, b.editor]) {
      expect(editor.nodes.get(nodeA).width).toBe(222);
      expect(editor.nodes.get(nodeB).width).toBe(333);
    }
    expect(roomNode(room, nodeA)?.width).toBe(222);
    expect(roomNode(room, nodeB)?.width).toBe(333);

    b.editor.history.undo();
    expect(b.editor.nodes.get(nodeB).width).not.toBe(333);
    expect(b.editor.nodes.get(nodeA).width).toBe(222);

    b.editor.history.undo();
    expect(b.editor.nodes.get(nodeB)).toBeFalsy();
    expect(b.editor.nodes.get(nodeA).width).toBe(222);

    await waitForStoreCondition(
      a.editor.store,
      () => !a.editor.nodes.get(nodeB)
    );
    expect(a.editor.nodes.get(nodeA).width).toBe(222);
    expect(roomNode(room, nodeB)).toBeUndefined();
  });

  test("a push the room rejects rolls back after a peer patch rebased over it", async () => {
    jest.useFakeTimers();
    const advanceTimers = async (ms: number) => {
      for (let index = 0; index < 8; index += 1) {
        await Promise.resolve();
      }
      jest.advanceTimersByTime(ms);
      for (let index = 0; index < 8; index += 1) {
        await Promise.resolve();
      }
    };
    const room = createRoom();
    const a = connectEditor(room, "a");
    const b = connectEditor(room, "b");
    await Promise.all([a.ready, b.ready]);
    const nodeA = addShape(a.editor, 400);
    const nodeB = addShape(b.editor, 900);
    b.editor.nodes.update(nodeB, { width: 333 });
    const initialSync = Promise.all([
      a.client.flush(),
      b.client.flush(),
      waitForStoreCondition(a.editor.store, () => !!a.editor.nodes.get(nodeB)),
      waitForStoreCondition(b.editor.store, () => !!b.editor.nodes.get(nodeA)),
    ]);
    await advanceTimers(50);
    await advanceTimers(50);
    await initialSync;

    await advanceTimers(50);
    b.editor.nodes.update(nodeB, { width: MAX_WIDTH + 1 });
    a.editor.nodes.update(nodeA, { width: 222 });
    const aFlush = a.client.flush();
    await advanceTimers(50);
    await advanceTimers(50);
    await aFlush;
    const bFlush = b.client.flush();
    await advanceTimers(50);
    await advanceTimers(50);
    await bFlush;

    expect(b.editor.nodes.get(nodeB).width).toBe(333);
    expect(b.editor.nodes.get(nodeA).width).toBe(222);
    expect(roomNode(room, nodeB)?.width).toBe(333);
  });

  test("a server-side write the room's validation rejects writes nothing", async () => {
    const room = createRoom();
    const a = connectEditor(room, "a");
    await a.ready;
    const nodeA = addShape(a.editor, 400);
    a.editor.nodes.update(nodeA, { width: 333 });
    await a.client.flush();

    await expect(
      room.updateStore((store) => {
        store.put({ ...store.get(nodeA), width: MAX_WIDTH + 1 } as any);
      })
    ).rejects.toThrow("width over the room limit");
    expect(roomNode(room, nodeA)?.width).toBe(333);
  });

  test("a client whose schema is ahead of the room is rejected", async () => {
    const room = createRoom();
    const futureSchema = createPunchSchema({
      migrations: [
        createMigrationSequence({
          sequence: [
            {
              id: "com.punchpress.future/1",
              scope: "store",
              up: () => undefined,
            },
          ],
          sequenceId: "com.punchpress.future",
        }),
      ],
    });
    const { client, errors, firstError } = connect(
      room,
      new Store({ schema: futureSchema }),
      "future"
    );

    await firstError;
    expect(errors).toEqual(["SERVER_TOO_OLD"]);
    expect(client.isConnectedToRoom).toBe(false);
    expect(room.getNumActiveSessions()).toBe(0);
  });
});
