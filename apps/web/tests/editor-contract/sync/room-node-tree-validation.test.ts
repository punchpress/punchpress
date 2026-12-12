import { afterEach, expect, test } from "bun:test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Editor } from "@punchpress/engine";
import { createPunchStore } from "@punchpress/punch-schema";
import { InMemorySocketPair, SyncClient } from "@punchpress/sync-core";
import { createRooms } from "../../../../sync-server/src/rooms";

const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
});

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
  room: ReturnType<ReturnType<typeof createRooms>["get"]>,
  store: any,
  sessionId: string
) => {
  const ready = Promise.withResolvers<void>();
  const pair = new InMemorySocketPair(room, sessionId);
  const client = new SyncClient({
    onLoad: () => ready.resolve(),
    onSyncError: () => undefined,
    socket: pair.clientSocket,
    store,
  });
  pair.connect();
  cleanups.push(() => client.close());
  return { client, ready: ready.promise };
};

test("the room refuses a delete that would orphan a peer's child node", async () => {
  const rooms = createRooms(mkdtempSync(join(tmpdir(), "pp-rooms-")));
  const room = rooms.get("tree");
  cleanups.push(() => room.close());
  const editor = new Editor();
  const a = connect(room, editor.store, "a");
  const bStore = createPunchStore();
  const b = connect(room, bStore, "b");
  await Promise.all([a.ready, b.ready]);

  editor.addShapeNode({ x: 100, y: 100 }, "ellipse");
  const first = editor.selectedNodeId as string;
  editor.addShapeNode({ x: 300, y: 100 }, "ellipse");
  editor.setSelectedNodes([first, editor.selectedNodeId as string]);
  editor.groupSelected();
  const groupId = editor.selectedNodeId as string;
  await a.client.flush();
  await waitForStoreCondition(bStore, () => !!bStore.get(groupId as any));

  bStore.remove([groupId as any]);
  await b.client.flush();

  const roomHas = (id: string) =>
    room.getCurrentSnapshot().documents.some((doc) => doc.state.id === id);
  expect(roomHas(groupId)).toBe(true);
  expect(bStore.get(groupId as any)).toBeTruthy();
});
