import { afterEach, describe, expect, test } from "bun:test";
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

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) {
    cleanup();
  }
});

// Resident pixels are a version number per node: each committed stroke adds
// one, undo/redo move it, and an encode names the version it captured.
const createResidentSurface = ({ resident = true } = {}) => {
  const versions = new Map<string, number>();
  const adopted: string[] = [];
  const released: string[] = [];
  const surface = {
    adopted,
    adoptSnapshot: (id: string) => adopted.push(id),
    released,
    releaseSurface: (id: string) => released.push(id),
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
  };
  return surface;
};

const createAssetStore = () => {
  const uploads: string[] = [];
  let gate: Promise<void> | null = null;
  const store: PunchAssetStore & {
    hold: () => () => void;
    uploads: string[];
  } = {
    hold: () => {
      let release = () => undefined;
      gate = new Promise((resolve) => {
        release = () => {
          gate = null;
          resolve();
        };
      });
      return release;
    },
    upload: async (asset, blob) => {
      uploads.push(`${asset.id}:${await blob.text()}`);
      await gate;
      return { src: `https://assets.test/${asset.id}.png` };
    },
    uploads,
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
  const pair = new InMemorySocketPair(room, sessionId);
  const client = new SyncClient({
    onLoad: () => undefined,
    onSyncError: () => undefined,
    socket: pair.clientSocket,
    store: editor.store,
  });
  pair.connect();
  cleanups.push(() => {
    client.close();
    editor.dispose();
  });
  return { client, editor };
};

const waitFor = async (check: () => boolean, label: string) => {
  const deadline = Date.now() + 2000;

  while (!check()) {
    if (Date.now() > deadline) {
      throw new Error(`Timed out waiting for ${label}`);
    }

    await sleep(5);
  }
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const insertImage = (editor: Editor) => {
  editor.insertNodes([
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
  editor.select(IMAGE_ID);
  editor.setActiveTool("brush");
  await editor
    .dispatchCanvasPointerDown({ point: { x, y: 50 } })
    ?.complete({ point: { x: x + 5, y: 55 } });
};

const assetIdOf = (editor: Editor) => editor.getNode(IMAGE_ID)?.assetId;

const roomAssetSrc = (room: SocketRoom<any>, assetId: string) =>
  room.getCurrentSnapshot().documents.find((doc) => doc.state.id === assetId)
    ?.state.props.src;

const setUpPainterAndPeer = async () => {
  const room = createRoom();
  const assets = createAssetStore();
  const painterSurface = createResidentSurface();
  const peerSurface = createResidentSurface();
  const painter = connectEditor(room, "painter", {
    assets,
    rasterSurface: painterSurface,
  });
  const peer = connectEditor(room, "peer", { rasterSurface: peerSurface });

  await waitFor(
    () => painter.client.isConnectedToRoom && peer.client.isConnectedToRoom,
    "room connection"
  );
  insertImage(painter.editor);
  await waitFor(
    () => assets.uploads.length === 1 && Boolean(peer.editor.getNode(IMAGE_ID)),
    "the imported image"
  );
  assets.uploads.length = 0;
  painter.editor.setRasterCheckpoints(true, { idleMs: IDLE_MS });
  peer.editor.setRasterCheckpoints(true, { idleMs: 10_000 });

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
    } = await setUpPainterAndPeer();

    await stroke(painter.editor, 30);
    await stroke(painter.editor, 50);
    await stroke(painter.editor, 70);
    expect(assets.uploads).toHaveLength(0);

    await waitFor(
      () => assetIdOf(peer.editor) !== initialAssetId,
      "the checkpoint at the peer"
    );
    await sleep(IDLE_MS * 3);

    const checkpointAssetId = assetIdOf(painter.editor);
    expect(checkpointAssetId).not.toBe(initialAssetId);
    expect(assets.uploads).toEqual([`${checkpointAssetId}:${IMAGE_ID}@v3`]);
    expect(assetIdOf(peer.editor)).toBe(checkpointAssetId);
    expect(peer.editor.getNode(IMAGE_ID).src).toBe(
      `https://assets.test/${checkpointAssetId}.png`
    );
    expect(roomAssetSrc(room, checkpointAssetId)).toBe(
      `https://assets.test/${checkpointAssetId}.png`
    );
    expect(painterSurface.adopted).toEqual([IMAGE_ID]);
    expect(painterSurface.released).toEqual([]);
    expect(peerSurface.released).toEqual([IMAGE_ID]);

    // Undo reverts the third stroke, not the checkpoint.
    painter.editor.undo();
    expect(painterSurface.version(IMAGE_ID)).toBe(2);
    expect(assetIdOf(painter.editor)).toBe(checkpointAssetId);

    await waitFor(
      () => assetIdOf(peer.editor) !== checkpointAssetId,
      "the undo checkpoint at the peer"
    );
    expect(assets.uploads.at(-1)).toBe(
      `${assetIdOf(painter.editor)}:${IMAGE_ID}@v2`
    );
  });

  test("a stroke during upload discards that checkpoint and publishes the newer pixels", async () => {
    const { assets, initialAssetId, painter, peer, room } =
      await setUpPainterAndPeer();
    const releaseUpload = assets.hold();

    await stroke(painter.editor);
    await waitFor(() => assets.uploads.length === 1, "the first upload");
    const discardedAssetId = assets.uploads[0].split(":")[0];

    await stroke(painter.editor, 70);
    releaseUpload();
    await waitFor(() => assets.uploads.length === 2, "the second upload");
    await waitFor(
      () => assetIdOf(peer.editor) !== initialAssetId,
      "the checkpoint at the peer"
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
    await waitFor(
      () => assetIdOf(peer.editor) !== initialAssetId,
      "the painter's checkpoint at the peer"
    );

    expect(peerSurface.released).toEqual([]);
    expect(peerSurface.version(IMAGE_ID)).toBe(1);
  });

  test("leaving the room mid-upload writes no checkpoint", async () => {
    const { assets, initialAssetId, painter } = await setUpPainterAndPeer();
    const releaseUpload = assets.hold();

    await stroke(painter.editor);
    await waitFor(() => assets.uploads.length === 1, "the upload");
    painter.editor.setRasterCheckpoints(false);
    releaseUpload();
    await sleep(IDLE_MS * 3);

    expect(assetIdOf(painter.editor)).toBe(initialAssetId);
  });

  test("failing uploads retry with a growing delay", async () => {
    const { assets, painter } = await setUpPainterAndPeer();
    const upload = assets.upload;
    let attempts = 0;
    assets.upload = () => {
      attempts += 1;
      return Promise.reject(new Error("offline"));
    };
    const error = console.error;
    console.error = () => undefined;

    await stroke(painter.editor);
    // Delays 20, 40, 80, 160 ms: four attempts in ~300 ms, not fifteen.
    await sleep(IDLE_MS * 15);
    console.error = error;
    assets.upload = upload;

    expect(attempts).toBeGreaterThanOrEqual(2);
    expect(attempts).toBeLessThanOrEqual(5);
  });

  test("a peer deleting the image releases its resident surface", async () => {
    const { painter, peerSurface } = await setUpPainterAndPeer();

    painter.editor.deleteNode(IMAGE_ID);
    await waitFor(
      () => peerSurface.released.includes(IMAGE_ID),
      "the released surface"
    );
  });

  test("a standalone editor never uploads painted pixels", async () => {
    const assets = createAssetStore();
    const surface = createResidentSurface();
    const editor = new Editor({ assets, rasterSurface: surface });
    cleanups.push(() => editor.dispose());

    insertImage(editor);
    await waitFor(() => assets.uploads.length === 1, "the imported image");
    const importedAssetId = assetIdOf(editor);

    await stroke(editor);
    await sleep(1600);

    expect(surface.version(IMAGE_ID)).toBe(1);
    expect(assets.uploads).toHaveLength(1);
    expect(assetIdOf(editor)).toBe(importedAssetId);
  });
});
