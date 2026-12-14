import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
} from "@punchpress/engine";

const SIZE = 20;

// Frame at the world origin holding Rasters "a" (opacity 1) and "b"
// (opacity 0.5). Surfaces become resident only when a test opens their
// gate; a layer whose gate fails never decodes. Reads return a uniform
// plane: red for "a" alone, blue for the two layers composited.
const createGatedScene = () => {
  const gates = new Map<string, { fail: () => void; open: () => void }>();
  const resident = new Set<string>();
  const editor = new Editor({
    rasterSurface: {
      ensureSurface: ({ id }) =>
        new Promise<void>((resolve, reject) => {
          gates.set(id, {
            fail: () => reject(new Error(`decode failed: ${id}`)),
            open: () => {
              resident.add(id);
              resolve();
            },
          });
        }),
      readPlanePixels: ({ layers, rect }) => {
        const color = layers.length === 1 ? [255, 0, 0, 255] : [0, 0, 255, 255];
        const data = new Uint8ClampedArray(rect.width * rect.height * 4);

        for (let index = 0; index < data.length; index += 4) {
          data.set(color, index);
        }

        return { data, height: rect.height, width: rect.width };
      },
      resolveSurface: (target) =>
        resident.has(target.id) ? { beginStroke: () => null } : null,
    },
  });
  const raster = (id: string, opacity: number) => ({
    ...createDefaultImageNode({
      height: SIZE,
      src: "data:image/png;base64,existing",
      width: SIZE,
    }),
    id,
    opacity,
    parentId: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
  });

  editor.getState().loadNodes([
    {
      ...createDefaultArtboardNode(),
      height: SIZE,
      id: "frame",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      width: SIZE,
    },
    raster("a", 1),
    raster("b", 0.5),
  ]);
  editor.selection.select("a");
  return { editor, gates };
};

const flushMicrotasks = async () => {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
};

const waitForColorRangeReady = (editor: Editor) => {
  if (editor.pixelSelection.colorRange.state?.status === "ready") {
    return Promise.resolve();
  }

  const deferred = Promise.withResolvers<void>();
  const unsubscribe = editor.selection.preview.subscribeInteraction(() => {
    if (editor.pixelSelection.colorRange.state?.status === "ready") {
      unsubscribe();
      deferred.resolve();
    }
  });
  return deferred.promise;
};

describe("Pixel sampling races", () => {
  test("a Magic Wand that finishes after a newer selection is dropped", async () => {
    const { editor, gates } = createGatedScene();

    editor.tools.setActive("magicWand");
    const session = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point: { x: 5, y: 5 },
    });

    session.complete({ dragDistancePx: 0, point: { x: 5, y: 5 } });
    editor.pixelSelection.selectRect({ height: 4, width: 4, x: 1, y: 1 });
    gates.get("a")?.open();
    await flushMicrotasks();

    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 4,
      width: 4,
      x: 1,
      y: 1,
    });
  });

  test("a Quick Selection stroke whose plane changed before sampling finished is dropped", async () => {
    const { editor, gates } = createGatedScene();

    editor.tools.setActive("quickSelection");
    const session = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point: { x: 5, y: 5 },
    });

    session.complete({ dragDistancePx: 0, point: { x: 5, y: 5 } });
    editor.nodes.update("frame", (node) => ({ ...node, height: 30 }));
    gates.get("a")?.open();
    await flushMicrotasks();

    expect(editor.pixelSelection.current).toBeNull();
  });

  test("Color Range keeps the newest Sample All Layers result", async () => {
    const { editor, gates } = createGatedScene();
    const colorRange = editor.pixelSelection.colorRange;

    colorRange.open({ sampleAllLayers: false });
    const first = gates.get("a");

    colorRange.update({ sampleAllLayers: true });
    expect(colorRange.state?.status).toBe("loading");

    gates.get("a")?.open();
    gates.get("b")?.open();
    await waitForColorRangeReady(editor);
    first?.open();
    await flushMicrotasks();

    colorRange.sampleAt({ x: 5, y: 5 });
    expect([colorRange.state?.status, colorRange.state?.colors]).toEqual([
      "ready",
      [{ b: 255, g: 0, r: 0 }],
    ]);
  });

  test("a layer that fails to decode is skipped and the rest still sample", async () => {
    const { editor, gates } = createGatedScene();
    const colorRange = editor.pixelSelection.colorRange;

    colorRange.open({ sampleAllLayers: true });
    gates.get("b")?.fail();
    gates.get("a")?.open();
    await waitForColorRangeReady(editor);

    colorRange.sampleAt({ x: 5, y: 5 });
    expect([colorRange.state?.status, colorRange.state?.colors]).toEqual([
      "ready",
      [{ b: 0, g: 0, r: 255 }],
    ]);
  });
});
