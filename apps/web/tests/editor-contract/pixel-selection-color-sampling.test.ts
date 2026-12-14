import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
  getMaskCoverage,
} from "@punchpress/engine";

const FRAME_ORIGIN = { x: 100, y: 50 };
const WIDTH = 200;
const HEIGHT = 100;

type Rgb = [number, number, number];

// White plane; a red block at x 20..59 with lighter strips at x 60..69
// (+20 red) and x 70..79 (+25 red), all y 20..59; a separate red block at
// x 120..139, y 30..49.
const colorAt = (x: number, y: number): Rgb => {
  if (y >= 20 && y < 60 && x >= 20 && x < 60) {
    return [200, 0, 0];
  }

  if (y >= 20 && y < 60 && x >= 60 && x < 70) {
    return [220, 0, 0];
  }

  if (y >= 20 && y < 60 && x >= 70 && x < 80) {
    return [225, 0, 0];
  }

  if (y >= 30 && y < 50 && x >= 120 && x < 140) {
    return [200, 0, 0];
  }

  return [255, 255, 255];
};

const createPlaneImage = () => {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);

  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      data.set([...colorAt(x, y), 255], (y * WIDTH + x) * 4);
    }
  }

  return { data, height: HEIGHT, width: WIDTH };
};

const createScene = () => {
  const reads: unknown[] = [];
  const editor = new Editor({
    rasterSurface: {
      readPlanePixels: ({ layers }) => {
        reads.push(layers);
        return createPlaneImage();
      },
      resolveSurface: () => ({ beginStroke: () => null }),
    },
  });
  const frame = {
    ...createDefaultArtboardNode(),
    height: HEIGHT,
    id: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, ...FRAME_ORIGIN },
    width: WIDTH,
  };
  const raster = {
    ...createDefaultImageNode({
      height: HEIGHT,
      src: "data:image/png;base64,existing",
      width: WIDTH,
    }),
    id: "raster",
    opacity: 0.5,
    parentId: frame.id,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, ...FRAME_ORIGIN },
  };

  editor.getState().loadNodes([frame, raster]);
  editor.selection.select(raster.id);
  editor.tools.setSelectionToolSettings({ antiAlias: false });
  return { editor, reads };
};

const world = (x: number, y: number) => ({
  x: x + FRAME_ORIGIN.x,
  y: y + FRAME_ORIGIN.y,
});

const flushMicrotasks = async () => {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
};

const waitForPixelSelectionRevision = (
  editor: Editor,
  previousRevision: number | undefined
) => {
  if (editor.pixelSelection.current?.revision !== previousRevision) {
    return Promise.resolve();
  }

  const deferred = Promise.withResolvers<void>();
  const unsubscribe = editor.pixelSelection.subscribe(() => {
    if (editor.pixelSelection.current?.revision !== previousRevision) {
      unsubscribe();
      deferred.resolve();
    }
  });
  return deferred.promise;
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

const click = async (
  editor: Editor,
  x: number,
  y: number,
  event: { altKey?: boolean; shiftKey?: boolean } = {},
  { expectSelectionChange = true }: { expectSelectionChange?: boolean } = {}
) => {
  const previousRevision = editor.pixelSelection.current?.revision;
  const session = editor.tools.dispatchCanvasPointerDown({
    event: { altKey: false, shiftKey: false, ...event },
    point: world(x, y),
  });

  session.complete({ dragDistancePx: 0, point: world(x, y) });
  if (expectSelectionChange) {
    await waitForPixelSelectionRevision(editor, previousRevision);
  } else {
    await flushMicrotasks();
  }
};

const coverage = (editor: Editor, x: number, y: number) =>
  getMaskCoverage(editor.pixelSelection.getMask(), x, y);

describe("Magic Wand", () => {
  test("a contiguous click selects connected pixels within tolerance on the active Raster", async () => {
    const { editor, reads } = createScene();

    editor.tools.setActive("magicWand");
    await click(editor, 30, 30);

    expect(reads).toEqual([
      [
        {
          bounds: { height: 100, width: 200, x: 0, y: 0 },
          opacity: 1,
          planeToSurface: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 },
          targetId: "raster",
          visibleBounds: { height: 100, width: 200, x: 0, y: 0 },
        },
      ],
    ]);
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 40,
      width: 60,
      x: 20,
      y: 20,
    });
    expect(coverage(editor, 130, 40)).toBe(0);

    editor.tools.setSelectionToolSettings({ tolerance: 10 });
    await click(editor, 30, 30);

    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 40,
      width: 40,
      x: 20,
      y: 20,
    });
  });

  test("non-contiguous selects every matching pixel; Shift adds and anti-aliasing softens the edge", async () => {
    const { editor } = createScene();

    editor.tools.setActive("magicWand");
    editor.tools.setSelectionToolSettings({ contiguous: false, tolerance: 0 });
    await click(editor, 30, 30);

    expect(coverage(editor, 130, 40)).toBe(255);
    expect(coverage(editor, 65, 30)).toBe(0);

    editor.tools.setSelectionToolSettings({
      antiAlias: true,
      contiguous: true,
    });
    await click(editor, 65, 30, { shiftKey: true });

    expect(coverage(editor, 65, 30)).toBe(255);
    expect(coverage(editor, 130, 40)).toBe(255);
    expect(coverage(editor, 70, 40)).toBe(85);

    editor.history.undo();
    expect(coverage(editor, 65, 30)).toBe(0);
  });

  test("a hidden active Raster is not sampled", async () => {
    const { editor, reads } = createScene();

    editor.nodes.toggleVisibility("raster");
    editor.tools.setActive("magicWand");
    await click(editor, 30, 30, {}, { expectSelectionChange: false });

    expect([reads, editor.pixelSelection.current]).toEqual([[], null]);
  });

  test("W picks Quick Selection and Shift+W switches to Magic Wand and back", () => {
    const { editor } = createScene();
    const press = (shiftKey: boolean) =>
      editor.tools.current.onKeyDown({ event: { shiftKey }, key: "w" });

    press(false);
    expect(editor.tools.active).toBe("quickSelection");
    press(true);
    expect(editor.tools.active).toBe("magicWand");
    press(false);
    expect(editor.tools.active).toBe("magicWand");
    press(true);
    expect(editor.tools.active).toBe("quickSelection");
  });
});

describe("Color Range", () => {
  test("fuzziness keeps half its distance fully selected and fades to zero at it", async () => {
    const { editor } = createScene();

    await editor.pixelSelection.selectColorRange({
      colors: [{ b: 0, g: 0, r: 200 }],
      fuzziness: 40,
    });

    expect(coverage(editor, 30, 30)).toBe(255);
    expect(coverage(editor, 65, 30)).toBe(255);
    expect(coverage(editor, 75, 30)).toBe(191);
    expect(coverage(editor, 130, 40)).toBe(255);
    expect(coverage(editor, 10, 10)).toBe(0);
  });

  test("the dialog samples canvas clicks and commits one selection step", async () => {
    const { editor } = createScene();
    const { colorRange } = editor.pixelSelection;

    colorRange.open({ fuzziness: 0 });
    await waitForColorRangeReady(editor);
    editor.tools.dispatchCanvasPointerDown({ event: {}, point: world(65, 30) });
    editor.tools.dispatchCanvasPointerDown({
      event: { shiftKey: true },
      point: world(75, 30),
    });

    expect(colorRange.state?.colors).toEqual([
      { b: 0, g: 0, r: 220 },
      { b: 0, g: 0, r: 225 },
    ]);
    expect(colorRange.commit()).toBe(true);
    expect(colorRange.state).toBeNull();
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 40,
      width: 20,
      x: 60,
      y: 20,
    });
  });
});

describe("Quick Selection", () => {
  test("a stroke grows to the color edge and later strokes add", async () => {
    const { editor } = createScene();

    editor.tools.setActive("quickSelection");
    editor.tools.setSelectionToolSettings({ quickSelectionSize: 6 });

    const firstRevision = editor.pixelSelection.current?.revision;
    const session = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point: world(30, 30),
    });

    session.update({ dragDistancePx: 10, point: world(40, 40) });
    session.complete({ dragDistancePx: 10, point: world(40, 40) });
    await waitForPixelSelectionRevision(editor, firstRevision);

    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 40,
      width: 60,
      x: 20,
      y: 20,
    });
    expect(editor.tools.selectionToolSettings.quickSelectionMode).toBe("add");

    const secondRevision = editor.pixelSelection.current?.revision;
    const second = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point: world(130, 40),
    });

    second.complete({ dragDistancePx: 0, point: world(130, 40) });
    await waitForPixelSelectionRevision(editor, secondRevision);

    expect(coverage(editor, 130, 40)).toBe(255);
    expect(coverage(editor, 30, 30)).toBe(255);
  });

  test("the options-bar mode is Quick Selection's own New, Add, or Subtract", async () => {
    const { editor } = createScene();

    editor.tools.setActive("quickSelection");
    editor.tools.setSelectionToolSettings({ quickSelectionSize: 6 });
    editor.pixelSelection.selectRect({ height: 100, width: 200, x: 0, y: 0 });
    expect([editor.tools.selectionMode, editor.tools.selectionModes]).toEqual([
      "replace",
      ["replace", "add", "subtract"],
    ]);

    editor.tools.setSelectionMode("subtract");
    const previousRevision = editor.pixelSelection.current?.revision;
    const session = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point: world(30, 30),
    });

    session.complete({ dragDistancePx: 0, point: world(30, 30) });
    await waitForPixelSelectionRevision(editor, previousRevision);

    expect([coverage(editor, 30, 30), coverage(editor, 130, 40)]).toEqual([
      0, 255,
    ]);
    expect(editor.tools.selectionToolSettings.mode).toBe("replace");
  });
});
