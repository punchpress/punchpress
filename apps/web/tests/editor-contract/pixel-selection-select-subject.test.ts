import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
  getMaskCoverage,
  type PixelSelectionHost,
} from "@punchpress/engine";

const WIDTH = 200;
const HEIGHT = 100;

// A blue 40×40 subject at x 80..119, y 30..69 on white.
const createPlaneImage = () => {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);

  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const subject = x >= 80 && x < 120 && y >= 30 && y < 70;

      data.set(
        subject ? [0, 0, 255, 255] : [255, 255, 255, 255],
        (y * WIDTH + x) * 4
      );
    }
  }

  return { data, height: HEIGHT, width: WIDTH };
};

// A half-size host mask, white over the same square.
const createHalfSizeMask = () => {
  const data = new Uint8ClampedArray(100 * 50 * 4);

  for (let y = 0; y < 50; y += 1) {
    for (let x = 0; x < 100; x += 1) {
      const subject = x >= 40 && x < 60 && y >= 15 && y < 35;

      data.set(
        subject ? [255, 255, 255, 255] : [0, 0, 0, 255],
        (y * 100 + x) * 4
      );
    }
  }

  return { data, height: 50, width: 100 };
};

const createScene = (pixelSelectionHost: PixelSelectionHost | null = null) => {
  const editor = new Editor({
    pixelSelectionHost,
    rasterSurface: {
      decodePng: () => Promise.resolve(createHalfSizeMask()),
      encodePng: () => Promise.resolve(new Blob(["composite"])),
      readPlanePixels: () => createPlaneImage(),
      resolveSurface: () => ({ beginStroke: () => null }),
    },
  });
  const frame = {
    ...createDefaultArtboardNode(),
    height: HEIGHT,
    id: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    width: WIDTH,
  };
  const raster = {
    ...createDefaultImageNode({
      height: HEIGHT,
      src: "data:image/png;base64,existing",
      width: WIDTH,
    }),
    id: "raster",
    parentId: frame.id,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
  };

  editor.getState().loadNodes([frame, raster]);
  editor.selection.select(raster.id);
  return editor;
};

const coverage = (editor: Editor, x: number, y: number) =>
  getMaskCoverage(editor.pixelSelection.getMask(), x, y);

describe("Select Subject", () => {
  test("without a host it selects what the plain ground surrounds, with soft edges", async () => {
    const editor = createScene();

    expect(await editor.pixelSelection.selectSubject()).toBe(true);
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 42,
      width: 42,
      x: 79,
      y: 29,
    });
    expect(coverage(editor, 100, 50)).toBe(255);
    expect(coverage(editor, 80, 50)).toBe(170);
    expect(coverage(editor, 79, 50)).toBe(85);
    expect(coverage(editor, 10, 10)).toBe(0);
  });

  test("a host mask at another size is resampled onto the plane", async () => {
    const requests: { height: number; width: number }[] = [];
    const editor = createScene({
      selectSubject: ({ height, width }) => {
        requests.push({ height, width });
        return Promise.resolve(new Blob(["mask"]));
      },
    });

    expect(await editor.pixelSelection.selectSubject()).toBe(true);
    expect(requests).toEqual([{ height: 100, width: 200 }]);
    expect(coverage(editor, 100, 50)).toBe(255);
    expect(coverage(editor, 10, 10)).toBe(0);
    expect(coverage(editor, 60, 50)).toBe(0);
  });

  test("a host result is dropped when the selection changed while it ran", async () => {
    const called = Promise.withResolvers<void>();
    const response = Promise.withResolvers<Blob>();
    const editor = createScene({
      selectSubject: () => {
        called.resolve();
        return response.promise;
      },
    });
    const pending = editor.pixelSelection.selectSubject();

    await called.promise;
    editor.pixelSelection.selectRect({ height: 10, width: 10, x: 0, y: 0 });
    response.resolve(new Blob(["mask"]));

    expect(await pending).toBe(false);
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 10,
      width: 10,
      x: 0,
      y: 0,
    });
  });
});
