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

const waitFor = async (check: () => boolean) => {
  const deadline = Date.now() + 2000;

  while (!check()) {
    if (Date.now() > deadline) {
      throw new Error("Timed out waiting for sync");
    }

    await new Promise((resolve) => setTimeout(resolve, 5));
  }
};

const connect = (
  room: ReturnType<ReturnType<typeof createRooms>["get"]>,
  store: any,
  sessionId: string
) => {
  const pair = new InMemorySocketPair(room, sessionId);
  const client = new SyncClient({
    onLoad: () => undefined,
    onSyncError: () => undefined,
    socket: pair.clientSocket,
    store,
  });
  pair.connect();
  cleanups.push(() => client.close());
  return client;
};

test("the room refuses a delete that would orphan a peer's child node", async () => {
  const rooms = createRooms(mkdtempSync(join(tmpdir(), "pp-rooms-")));
  const room = rooms.get("tree");
  cleanups.push(() => room.close());
  const editor = new Editor();
  const a = connect(room, editor.store, "a");
  // A bare store has no editor cleanup that would delete the children too.
  const bStore = createPunchStore();
  const b = connect(room, bStore, "b");
  await waitFor(() => a.isConnectedToRoom && b.isConnectedToRoom);

  editor.addShapeNode({ x: 100, y: 100 }, "ellipse");
  const first = editor.selectedNodeId as string;
  editor.addShapeNode({ x: 300, y: 100 }, "ellipse");
  editor.setSelectedNodes([first, editor.selectedNodeId as string]);
  editor.groupSelected();
  const groupId = editor.selectedNodeId as string;
  await a.flush();
  await waitFor(() => !!bStore.get(groupId as any));

  const warn = console.warn;
  console.warn = () => undefined;
  bStore.remove([groupId as any]);
  await b.flush();
  console.warn = warn;

  const roomHas = (id: string) =>
    room.getCurrentSnapshot().documents.some((doc) => doc.state.id === id);
  expect(roomHas(groupId)).toBe(true);
  expect(bStore.get(groupId as any)).toBeTruthy();
});
