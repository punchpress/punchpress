import { afterEach, describe, expect, jest, test } from "bun:test";
import {
  createDefaultImageNode,
  Editor,
  type PunchAssetStore,
  type RasterTarget,
} from "@punchpress/engine";
import {
  InMemorySocketPair,
  SocketRoom,
  SyncClient,
} from "@punchpress/sync-core";

const IDLE_MS = 20;
const IMAGE_ID = "raster";
const cleanups: (() => void)[] = [];

const flushMicrotasks = async () => {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
};

const advanceTimers = async (ms: number) => {
  await flushMicrotasks();
  jest.advanceTimersByTime(ms);
  await flushMicrotasks();
};

const flushSyncUnderFakeTimers = async (client: SyncClient<any>) => {
  const pending = client.flush();
  await advanceTimers(50);
  await advanceTimers(50);
  await pending;
};

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
  jest.useRealTimers();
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

const createResidentSurface = ({ resident = true } = {}) => {
  const versions = new Map<string, number>();
  const adopted: string[] = [];
  const released: string[] = [];
  const releaseWaiters = new Set<() => void>();
  const surface = {
    adopted,
    adoptSnapshot: (id: string) => adopted.push(id),
    released,
    releaseSurface: (id: string) => {
      released.push(id);
      for (const notify of [...releaseWaiters]) {
        notify();
      }
    },
    resolveSurface: (target: RasterTarget) => ({
      beginStroke: () => ({
        applyDabs: () => undefined,
        cancel: () => undefined,
        commit: () => {
          const bump = (delta: number) =>
            versions.set(target.id, (versions.get(target.id) ?? 0) + delta);
          bump(1);
          return {
            dirtyRegion: { height: 10, width: 10, x: 0, y: 0 },
            patch: { redo: () => bump(1), undo: () => bump(-1) },
            targetId: target.id,
          };
        },
      }),
    }),
    snapshotSurfaceAsync: async (
      id: string,
      region: { height: number; width: number }
    ) =>
      resident
        ? {
            height: region.height,
            pixelHeight: region.height,
            pixelWidth: region.width,
            src: `data:image/png;base64,${btoa(`${id}@v${versions.get(id) ?? 0}`)}`,
            width: region.width,
          }
        : null,
    version: (id: string) => versions.get(id) ?? 0,
    waitForRelease: (id: string) => {
      if (released.includes(id)) {
        return Promise.resolve();
      }

      const deferred = Promise.withResolvers<void>();
      const check = () => {
        if (released.includes(id)) {
          releaseWaiters.delete(check);
          deferred.resolve();
        }
      };
      releaseWaiters.add(check);
      return deferred.promise;
    },
  };
  return surface;
};

const createAssetStore = () => {
  const uploads: string[] = [];
  const uploadWaiters = new Set<() => void>();
  let gate: Promise<void> | null = null;
  let failureError: Error | null = null;
  let attempts = 0;

  const notifyUploadWaiters = () => {
    for (const notify of [...uploadWaiters]) {
      notify();
    }
  };

  const store: PunchAssetStore & {
    attempts: () => number;
    failWith: (error: Error | null) => void;
    hold: () => () => void;
    uploads: string[];
    waitForUploads: (count: number) => Promise<void>;
  } = {
    attempts: () => attempts,
    failWith: (error) => {
      failureError = error;
    },
    hold: () => {
      const deferred = Promise.withResolvers<void>();
      gate = deferred.promise;
      return () => {
        gate = null;
        deferred.resolve();
      };
    },
    upload: async (asset, blob) => {
      attempts += 1;
      if (failureError) {
        throw failureError;
      }

      uploads.push(`${asset.id}:${await blob.text()}`);
      notifyUploadWaiters();
      await gate;
      return { src: `https://assets.test/${asset.id}.png` };
    },
    uploads,
    waitForUploads: (count) => {
      if (uploads.length >= count) {
        return Promise.resolve();
      }

      const deferred = Promise.withResolvers<void>();
      const check = () => {
        if (uploads.length >= count) {
          uploadWaiters.delete(check);
          deferred.resolve();
        }
      };
      uploadWaiters.add(check);
      return deferred.promise;
    },
  };
  return store;
};

const createRoom = () => {
  const seed = new Editor();
  const room = new SocketRoom({
    initialSnapshot: seed.store.getStoreSnapshot("document"),
    schema: seed.store.schema,
  });
  cleanups.push(() => room.close());
  return room;
};

const connectEditor = (
  room: SocketRoom<any>,
  sessionId: string,
  options: ConstructorParameters<typeof Editor>[0]
) => {
  const editor = new Editor(options);
  const ready = Promise.withResolvers<void>();
  const pair = new InMemorySocketPair(room, sessionId);
  const client = new SyncClient({
    onLoad: () => ready.resolve(),
    onSyncError: () => undefined,
    socket: pair.clientSocket,
    store: editor.store,
  });
  pair.connect();
  cleanups.push(() => {
    client.close();
    editor.dispose();
  });
  return { client, editor, ready: ready.promise };
};

const insertImage = (editor: Editor) => {
  editor.nodes.insert([
    {
      ...createDefaultImageNode({
        height: 100,
        src: "data:image/png;base64,b3JpZ2luYWw=",
        width: 100,
      }),
      id: IMAGE_ID,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    },
  ]);
};

const stroke = async (editor: Editor, x = 50) => {
  editor.selection.select(IMAGE_ID);
  editor.tools.setActive("brush");
  await editor.tools
    .dispatchCanvasPointerDown({ point: { x, y: 50 } })
    ?.complete({ point: { x: x + 5, y: 55 } });
};

const assetIdOf = (editor: Editor) => editor.nodes.get(IMAGE_ID)?.assetId;

const roomAssetSrc = (room: SocketRoom<any>, assetId: string) =>
  room.getCurrentSnapshot().documents.find((doc) => doc.state.id === assetId)
    ?.state.props.src;

const setUpPainterAndPeer = async ({ fakeTimers = false } = {}) => {
  if (fakeTimers) {
    jest.useFakeTimers();
  }
  const room = createRoom();
  const assets = createAssetStore();
  const painterSurface = createResidentSurface();
  const peerSurface = createResidentSurface();
  const painter = connectEditor(room, "painter", {
    assets,
    rasterSurface: painterSurface,
  });
  const peer = connectEditor(room, "peer", { rasterSurface: peerSurface });

  await Promise.all([painter.ready, peer.ready]);
  insertImage(painter.editor);
  await assets.waitForUploads(1);
  await waitForStoreCondition(painter.editor.store, () =>
    Boolean(painter.editor.nodes.get(IMAGE_ID)?.src?.startsWith("https://"))
  );
  const peerReady = waitForStoreCondition(peer.editor.store, () =>
    Boolean(peer.editor.nodes.get(IMAGE_ID))
  );
  if (fakeTimers) {
    await flushSyncUnderFakeTimers(painter.client);
  }
  await peerReady;
  assets.uploads.length = 0;
  painter.editor.collaboration.setRasterCheckpoints(true, { idleMs: IDLE_MS });
  peer.editor.collaboration.setRasterCheckpoints(true, { idleMs: 10_000 });

  return {
    assets,
    initialAssetId: assetIdOf(painter.editor),
    painter,
    painterSurface,
    peer,
    peerSurface,
    room,
  };
};

describe("raster idle checkpoint", () => {
  test("quick strokes publish once, as a new uploaded asset, outside undo", async () => {
    const {
      assets,
      initialAssetId,
      painter,
      painterSurface,
      peer,
      peerSurface,
      room,
    } = await setUpPainterAndPeer({ fakeTimers: true });

    await stroke(painter.editor, 30);
    await stroke(painter.editor, 50);
    await stroke(painter.editor, 70);
    expect(assets.uploads).toHaveLength(0);

    const painterCheckpointed = waitForStoreCondition(
      painter.editor.store,
      () => assetIdOf(painter.editor) !== initialAssetId
    );
    const peerUpdated = waitForStoreCondition(
      peer.editor.store,
      () => assetIdOf(peer.editor) !== initialAssetId
    );
    await advanceTimers(IDLE_MS);
    await painterCheckpointed;
    await flushSyncUnderFakeTimers(painter.client);
    await peerUpdated;
    await advanceTimers(IDLE_MS * 3);

    const checkpointAssetId = assetIdOf(painter.editor);
    expect(checkpointAssetId).not.toBe(initialAssetId);
    expect(assets.uploads).toEqual([`${checkpointAssetId}:${IMAGE_ID}@v3`]);
    expect(assetIdOf(peer.editor)).toBe(checkpointAssetId);
    expect(peer.editor.nodes.get(IMAGE_ID).src).toBe(
      `https://assets.test/${checkpointAssetId}.png`
    );
    expect(roomAssetSrc(room, checkpointAssetId)).toBe(
      `https://assets.test/${checkpointAssetId}.png`
    );
    expect(painterSurface.adopted).toEqual([IMAGE_ID]);
    expect(painterSurface.released).toEqual([]);
    expect(peerSurface.released).toEqual([IMAGE_ID]);

    painter.editor.history.undo();
    expect(painterSurface.version(IMAGE_ID)).toBe(2);
    expect(assetIdOf(painter.editor)).toBe(checkpointAssetId);

    const painterUndoCheckpointed = waitForStoreCondition(
      painter.editor.store,
      () => assetIdOf(painter.editor) !== checkpointAssetId
    );
    const undoPropagated = waitForStoreCondition(
      peer.editor.store,
      () => assetIdOf(peer.editor) !== checkpointAssetId
    );
    await advanceTimers(IDLE_MS);
    await painterUndoCheckpointed;
    await flushSyncUnderFakeTimers(painter.client);
    await undoPropagated;
    expect(assets.uploads.at(-1)).toBe(
      `${assetIdOf(painter.editor)}:${IMAGE_ID}@v2`
    );
  });

  test("a stroke during upload discards that checkpoint and publishes the newer pixels", async () => {
    const { assets, initialAssetId, painter, peer, room } =
      await setUpPainterAndPeer();
    const releaseUpload = assets.hold();

    await stroke(painter.editor);
    await assets.waitForUploads(1);
    const discardedAssetId = assets.uploads[0].split(":")[0];

    await stroke(painter.editor, 70);
    releaseUpload();
    await assets.waitForUploads(2);
    await waitForStoreCondition(
      peer.editor.store,
      () => assetIdOf(peer.editor) !== initialAssetId
    );

    expect(assets.uploads[1]).toBe(
      `${assetIdOf(painter.editor)}:${IMAGE_ID}@v2`
    );
    expect(assetIdOf(peer.editor)).toBe(assetIdOf(painter.editor));
    expect(roomAssetSrc(room, discardedAssetId)).toBeUndefined();
  });

  test("a peer with unpublished strokes keeps its resident pixels", async () => {
    const { initialAssetId, painter, peer, peerSurface } =
      await setUpPainterAndPeer();

    await stroke(peer.editor);
    await stroke(painter.editor);
    await waitForStoreCondition(
      peer.editor.store,
      () => assetIdOf(peer.editor) !== initialAssetId
    );

    expect(peerSurface.released).toEqual([]);
    expect(peerSurface.version(IMAGE_ID)).toBe(1);
  });

  test("leaving the room mid-upload writes no checkpoint", async () => {
    const { assets, initialAssetId, painter } = await setUpPainterAndPeer({
      fakeTimers: true,
    });
    const releaseUpload = assets.hold();

    await stroke(painter.editor);
    await advanceTimers(IDLE_MS);
    await assets.waitForUploads(1);
    painter.editor.collaboration.setRasterCheckpoints(false);
    releaseUpload();
    await advanceTimers(IDLE_MS * 3);

    expect(assetIdOf(painter.editor)).toBe(initialAssetId);
  });

  test("failing uploads retry with a growing delay", async () => {
    const { assets, painter } = await setUpPainterAndPeer({ fakeTimers: true });
    const initialAttempts = assets.attempts();
    assets.failWith(new Error("offline"));

    await stroke(painter.editor);
    for (let step = 0; step < 15; step += 1) {
      await advanceTimers(IDLE_MS);
    }

    const retryAttempts = assets.attempts() - initialAttempts;
    expect(retryAttempts).toBeGreaterThanOrEqual(2);
    expect(retryAttempts).toBeLessThanOrEqual(5);
  });

  test("a peer deleting the image releases its resident surface", async () => {
    const { painter, peerSurface } = await setUpPainterAndPeer();

    painter.editor.nodes.delete(IMAGE_ID);
    await peerSurface.waitForRelease(IMAGE_ID);
  });

  test("a standalone editor never uploads painted pixels", async () => {
    jest.useFakeTimers();
    const assets = createAssetStore();
    const surface = createResidentSurface();
    const editor = new Editor({ assets, rasterSurface: surface });
    cleanups.push(() => editor.dispose());

    insertImage(editor);
    await assets.waitForUploads(1);
    const importedAssetId = assetIdOf(editor);

    await stroke(editor);
    await advanceTimers(1600);

    expect(surface.version(IMAGE_ID)).toBe(1);
    expect(assets.uploads).toHaveLength(1);
    expect(assetIdOf(editor)).toBe(importedAssetId);
  });
});
