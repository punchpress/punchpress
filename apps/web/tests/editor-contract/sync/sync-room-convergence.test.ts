import { afterEach, describe, expect, test } from "bun:test";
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

const connect = (
  room: SocketRoom<any>,
  store: Store<any>,
  sessionId: string
) => {
  const pair = new InMemorySocketPair(room, sessionId);
  const errors: string[] = [];
  const client = new SyncClient({
    onLoad: () => undefined,
    onSyncError: (reason) => errors.push(reason),
    socket: pair.clientSocket,
    store,
  });
  pair.connect();
  cleanups.push(() => client.close());
  return { client, errors };
};

const connectEditor = (room: SocketRoom<any>, sessionId: string) => {
  const editor = new Editor();
  const { client } = connect(room, editor.store, sessionId);
  return { client, editor };
};

const waitFor = async (check: () => boolean) => {
  const deadline = Date.now() + 2000;

  while (!check()) {
    if (Date.now() > deadline) {
      throw new Error("Timed out waiting for sync");
    }

    await new Promise((resolve) => setTimeout(resolve, 5));
  }
};

const addShape = (editor: Editor, x: number) => {
  editor.addShapeNode({ x, y: 300 }, "ellipse");
  return editor.selectedNodeId as string;
};

const roomNode = (room: SocketRoom<any>, id: string) =>
  room.getCurrentSnapshot().documents.find((doc) => doc.state.id === id)
    ?.state as { width: number } | undefined;

describe("sync room convergence", () => {
  test("two editors converge through one room and keep their own undo", async () => {
    const room = createRoom();
    const a = connectEditor(room, "a");
    const b = connectEditor(room, "b");
    await waitFor(
      () => a.client.isConnectedToRoom && b.client.isConnectedToRoom
    );

    const nodeA = addShape(a.editor, 400);
    await waitFor(() => !!b.editor.getNode(nodeA));
    expect(b.editor.getNode(nodeA).type).toBe("shape");

    const nodeB = addShape(b.editor, 900);
    await waitFor(() => !!a.editor.getNode(nodeB));

    // Both edits are unconfirmed when the other's patch arrives, so each
    // client rebases its own pending change over the peer's.
    a.editor.updateNode(nodeA, { width: 222 });
    b.editor.updateNode(nodeB, { width: 333 });
    await waitFor(
      () =>
        a.editor.getNode(nodeB)?.width === 333 &&
        b.editor.getNode(nodeA)?.width === 222
    );
    await Promise.all([a.client.flush(), b.client.flush()]);

    for (const editor of [a.editor, b.editor]) {
      expect(editor.getNode(nodeA).width).toBe(222);
      expect(editor.getNode(nodeB).width).toBe(333);
    }
    expect(roomNode(room, nodeA)?.width).toBe(222);
    expect(roomNode(room, nodeB)?.width).toBe(333);

    b.editor.undo();
    expect(b.editor.getNode(nodeB).width).not.toBe(333);
    expect(b.editor.getNode(nodeA).width).toBe(222);

    b.editor.undo();
    expect(b.editor.getNode(nodeB)).toBeFalsy();
    expect(b.editor.getNode(nodeA).width).toBe(222);

    await waitFor(() => !a.editor.getNode(nodeB));
    expect(a.editor.getNode(nodeA).width).toBe(222);
    expect(roomNode(room, nodeB)).toBeUndefined();
  });

  test("a push the room rejects rolls back after a peer patch rebased over it", async () => {
    const room = createRoom();
    const a = connectEditor(room, "a");
    const b = connectEditor(room, "b");
    await waitFor(
      () => a.client.isConnectedToRoom && b.client.isConnectedToRoom
    );
    const nodeA = addShape(a.editor, 400);
    const nodeB = addShape(b.editor, 900);
    b.editor.updateNode(nodeB, { width: 333 });
    await waitFor(() => !!(a.editor.getNode(nodeB) && b.editor.getNode(nodeA)));
    await Promise.all([a.client.flush(), b.client.flush()]);

    // B's rejected push is still pending when A's patch rebases B, so the
    // rollback needs the speculative changes that rebase re-derived.
    // Past the room's 16ms data batching, so A's patch reaches B on its own.
    await new Promise((resolve) => setTimeout(resolve, 50));
    b.editor.updateNode(nodeB, { width: MAX_WIDTH + 1 });
    a.editor.updateNode(nodeA, { width: 222 });
    await a.client.flush();
    await b.client.flush();

    expect(b.editor.getNode(nodeB).width).toBe(333);
    expect(b.editor.getNode(nodeA).width).toBe(222);
    expect(roomNode(room, nodeB)?.width).toBe(333);
  });

  test("a server-side write the room's validation rejects writes nothing", async () => {
    const room = createRoom();
    const a = connectEditor(room, "a");
    await waitFor(() => a.client.isConnectedToRoom);
    const nodeA = addShape(a.editor, 400);
    a.editor.updateNode(nodeA, { width: 333 });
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
    const { client, errors } = connect(
      room,
      new Store({ schema: futureSchema }),
      "future"
    );

    await waitFor(() => errors.length > 0);
    expect(errors).toEqual(["SERVER_TOO_OLD"]);
    expect(client.isConnectedToRoom).toBe(false);
    expect(room.getNumActiveSessions()).toBe(0);
  });
});
