import { expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import {
  InMemorySocketPair,
  SocketRoom,
  SyncClient,
} from "@punchpress/sync-core";

const startPair = async (holdFirst = () => false) => {
  const seed = new Editor();
  seed.nodes.addShape({ x: 400, y: 300 }, "ellipse");
  const id = seed.selection.id!;
  const room = new SocketRoom({
    initialSnapshot: seed.store.getStoreSnapshot("document"),
    schema: seed.store.schema,
  });
  const join = async (name: string) => {
    const editor = new Editor();
    const pair = new InMemorySocketPair(room, name);
    const ready = Promise.withResolvers<void>();
    const client = new SyncClient({
      onRemoteUpdate: editor.history.rebaseChange,
      isBusy: () => editor.history.hasOpenStep || (name === "a" && holdFirst()),
      onLoad: () => ready.resolve(),
      onSyncError: (reason) => ready.reject(new Error(reason)),
      socket: pair.clientSocket,
      store: editor.store,
    });
    pair.connect();
    await ready.promise;
    return { client, editor, pair, node: () => editor.nodes.get(id)! };
  };
  const a = await join("a");
  const b = await join("b");
  return {
    a,
    b,
    id,
    close() {
      a.client.close();
      b.client.close();
      room.close();
    },
  };
};

test("Undo and Redo keep the other person's edits to the same layer", async () => {
  const { a, b, id, close } = await startPair();
  try {
    const before = a.node();
    a.editor.nodes.update(id, { width: 222, transform: { x: 440 } });
    await a.client.flush();
    b.editor.nodes.update(id, { height: 193, transform: { y: 360 } });
    await b.client.flush();
    await until(
      a.editor,
      () => a.node().height === 193 && a.node().transform.y === 360
    );
    a.editor.history.undo();
    expect(a.node()).toMatchObject({
      width: before.width,
      height: 193,
      transform: { x: 400, y: 360 },
    });
    await a.client.flush();
    b.editor.nodes.update(id, { height: 251 });
    await b.client.flush();
    await until(a.editor, () => a.node().height === 251);
    a.editor.history.redo();
    expect(a.node()).toMatchObject({
      width: 222,
      height: 251,
      transform: { x: 440, y: 360 },
    });
  } finally {
    close();
  }
});

test("undoing an earlier edit cannot overwrite a later peer value or revive a deleted layer", async () => {
  const { a, b, id, close } = await startPair();
  try {
    a.editor.nodes.update(id, { width: 180 });
    a.editor.nodes.update(id, { width: 220 });
    await a.client.flush();
    b.editor.nodes.update(id, { width: 264 });
    await b.client.flush();
    await until(a.editor, () => a.node().width === 264);
    a.editor.history.undo();
    expect(a.node().width).toBe(264);
    b.editor.selection.set([id]);
    b.editor.nodes.deleteSelected();
    await b.client.flush();
    await until(a.editor, () => !a.node());
    a.editor.history.undo();
    expect(a.node()).toBeFalsy();
    a.editor.history.redo();
    expect(a.node()).toBeFalsy();
  } finally {
    close();
  }
});

test("Undo after a held gesture restores the peer value accepted just before the local change", async () => {
  const { a, b, id, close } = await startPair();
  try {
    const mark = a.editor.history.mark("drag");
    b.editor.nodes.update(id, { transform: { x: 220 } });
    await b.client.flush();
    expect(a.node().transform.x).toBe(400);
    a.editor.nodes.update(id, { transform: { x: 465 } });
    a.editor.history.commit(mark);
    await a.client.flush();
    await until(b.editor, () => b.node().transform.x === 465);
    a.editor.history.undo();
    await a.client.flush();
    expect(a.node().transform.x).toBe(220);
    await until(b.editor, () => b.node().transform.x === 220);
    a.editor.history.redo();
    expect(a.node().transform.x).toBe(465);
  } finally {
    close();
  }
});

test("two local edits sent together retain both Undo stops over a peer's write", async () => {
  let holding = false;
  const { a, b, id, close } = await startPair(() => holding);
  try {
    holding = true;
    const startingWidth = a.node().width;
    b.editor.nodes.update(id, { width: 308, height: 190 });
    await b.client.flush();
    expect(a.node().width).toBe(startingWidth);
    a.editor.nodes.update(id, { width: 248 });
    a.editor.nodes.update(id, { width: 267 });
    holding = false;
    await a.client.flush();
    await until(b.editor, () => b.node().width === 267);
    a.editor.history.undo();
    expect(a.node()).toMatchObject({ width: 248, height: 190 });
    a.editor.history.undo();
    expect(a.node()).toMatchObject({ width: 308, height: 190 });
    a.editor.history.redo();
    expect(a.node()).toMatchObject({ width: 248, height: 190 });
    a.editor.history.redo();
    expect(a.node()).toMatchObject({ width: 267, height: 190 });
  } finally {
    close();
  }
});

test("Redo only restores fields actually undone when a peer reset the same width", async () => {
  const { a, b, id, close } = await startPair();
  try {
    const width = a.node().width;
    a.editor.nodes.update(id, { width: 220, transform: { x: 485 } });
    await a.client.flush();
    await until(b.editor, () => b.node().width === 220);
    b.editor.nodes.update(id, { width });
    await b.client.flush();
    await until(a.editor, () => a.node().width === width);
    a.editor.history.undo();
    expect(a.node()).toMatchObject({ width, transform: { x: 400 } });
    a.editor.history.redo();
    expect(a.node()).toMatchObject({ width, transform: { x: 485 } });
  } finally {
    close();
  }
});

for (const reconnect of [false, true]) {
  test(`Undo keeps a peer's update matching an older value ${reconnect ? "on reconnect" : "while online"}`, async () => {
    const { a, b, id, close } = await startPair();
    try {
      a.editor.nodes.update(id, { width: 235, transform: { x: 480 } });
      await a.client.flush();
      await until(b.editor, () => b.node().width === 235);
      a.editor.nodes.update(id, { width: 262 });
      await a.client.flush();
      await until(b.editor, () => b.node().width === 262);
      if (reconnect) a.pair.disconnect();
      b.editor.nodes.update(id, { width: 235 });
      await b.client.flush();
      if (reconnect) a.pair.connect();
      await until(a.editor, () => a.node().width === 235);
      a.editor.history.undo();
      a.editor.history.undo();
      expect(a.node()).toMatchObject({ width: 235, transform: { x: 400 } });
      a.editor.history.redo();
      a.editor.history.redo();
      expect(a.node()).toMatchObject({ width: 235, transform: { x: 480 } });
    } finally {
      close();
    }
  });
}
test("Redo preserves a remote value matching an intermediate local step", async () => {
  const { a, b, id, close } = await startPair();
  try {
    a.editor.nodes.update(id, { width: 250 });
    a.editor.nodes.update(id, { width: 277, transform: { x: 485 } });
    await a.client.flush();
    await until(b.editor, () => b.node().width === 277);
    a.editor.history.undo();
    a.editor.history.undo();
    await a.client.flush();
    await until(b.editor, () => b.node().width === a.node().width);
    b.editor.nodes.update(id, { width: 250 });
    await b.client.flush();
    await until(a.editor, () => a.node().width === 250);
    a.editor.history.redo();
    a.editor.history.redo();
    expect(a.node()).toMatchObject({ width: 250, transform: { x: 485 } });
  } finally {
    close();
  }
});

for (const remove of [false, true]) {
  test(`replaying creation keeps a peer's ${remove ? "deletion" : "edits"}`, async () => {
    const { a, b, close } = await startPair();
    try {
      a.editor.nodes.addShape({ x: 330, y: 310 }, "ellipse");
      const layer = a.editor.selection.id!;
      await a.client.flush();
      await until(b.editor, () => !!b.editor.nodes.get(layer));
      if (remove) {
        b.editor.selection.set([layer]);
        b.editor.nodes.deleteSelected();
      } else {
        b.editor.nodes.update(layer, { width: 317 });
      }
      await b.client.flush();
      await until(a.editor, () =>
        remove
          ? !a.editor.nodes.get(layer)
          : a.editor.nodes.get(layer)?.width === 317
      );
      const peerResult = b.editor.nodes.get(layer);
      a.editor.history.undo();
      expect(a.editor.nodes.get(layer)).toBeNull();
      a.editor.history.redo();
      expect(a.editor.nodes.get(layer)).toEqual(peerResult);
    } finally {
      close();
    }
  });
}

const until = (editor: Editor, ready: () => boolean) => {
  if (ready()) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const unsubscribe = editor.store.listen(() => {
      if (ready()) {
        unsubscribe();
        resolve();
      }
    });
  });
};
