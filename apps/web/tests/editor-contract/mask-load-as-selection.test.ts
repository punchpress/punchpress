import { describe, expect, test } from "bun:test";
import { getMaskCoverage } from "@punchpress/engine";
import { createPixelScene } from "./pixel-selection-scene";

// The Raster sits at Frame (20, 10), so plane (x, y) is mask (x - 20, y - 10).
const RASTER_BOX = { height: 60, width: 100, x: 20, y: 10 };

// A 4×2 mask block at plane (30, 20): the top row opaque, the bottom half.
const paintMaskBlock = (editor) =>
  editor.appearance.masks.add(
    {
      coverage: {
        data: new Uint8ClampedArray([255, 255, 255, 255, 128, 128, 128, 128]),
        height: 2,
        matrix: { a: 1, b: 0, c: 0, d: 1, e: 130, f: 70 },
        width: 4,
      },
    },
    "raster"
  );

const coverageAt = (editor, points: [number, number][]) => {
  const mask = editor.pixelSelection.getMask();

  return points.map(([x, y]) => getMaskCoverage(mask, x, y));
};

describe("Load layer mask as selection", () => {
  test("loads the mask's own values into plane space, even while disabled", () => {
    const { editor } = createPixelScene({ rasterBox: RASTER_BOX });
    paintMaskBlock(editor);
    editor.appearance.masks.set({ enabled: false }, "raster");

    expect(editor.pixelSelection.loadMask("raster")).toBe(true);

    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 2,
      width: 4,
      x: 30,
      y: 20,
    });
    expect(
      coverageAt(editor, [
        [30, 20],
        [33, 20],
        [31, 21],
        [29, 20],
        [34, 21],
      ])
    ).toEqual([255, 255, 128, 0, 0]);
  });

  test("a Reveal-type mask selects the whole plane outside its pixels", () => {
    const { editor } = createPixelScene({ rasterBox: RASTER_BOX });
    paintMaskBlock(editor);
    editor.appearance.masks.invert("raster");

    editor.pixelSelection.loadMask("raster");

    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 100,
      width: 200,
      x: 0,
      y: 0,
    });
    expect(
      coverageAt(editor, [
        [0, 0],
        [199, 99],
        [30, 20],
        [31, 21],
      ])
    ).toEqual([255, 255, 0, 127]);
  });

  test("Shift-Alt intersects with the selection in one undo step", () => {
    const { editor } = createPixelScene({ rasterBox: RASTER_BOX });
    paintMaskBlock(editor);
    editor.pixelSelection.selectRect({ height: 10, width: 2, x: 32, y: 15 });

    editor.pixelSelection.loadMask("raster", { mode: "intersect" });

    expect(
      coverageAt(editor, [
        [31, 20],
        [32, 20],
        [33, 21],
        [32, 15],
      ])
    ).toEqual([0, 255, 128, 0]);

    editor.history.undo();

    expect(coverageAt(editor, [[32, 15]])).toEqual([255]);
  });

  test("an unpainted Hide All mask deselects; Reveal All selects all", () => {
    const { editor } = createPixelScene({ rasterBox: RASTER_BOX });
    editor.pixelSelection.selectRect({ height: 10, width: 10, x: 0, y: 0 });
    editor.appearance.masks.add("hide", "raster");

    editor.pixelSelection.loadMask("raster");
    expect(editor.pixelSelection.getMask()).toBeNull();

    editor.appearance.masks.delete("raster");
    editor.appearance.masks.add("reveal", "raster");
    editor.pixelSelection.loadMask("raster");
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 100,
      width: 200,
      x: 0,
      y: 0,
    });
  });
});

describe("Add Layer Mask from a selection", () => {
  test("Reveal Selection masks to the selection and consumes it in one step", () => {
    const { editor } = createPixelScene({ rasterBox: RASTER_BOX });
    editor.pixelSelection.selectRect({ height: 2, width: 3, x: 30, y: 20 });

    expect(editor.appearance.masks.canAdd("selection", "raster")).toBe(true);
    expect(editor.appearance.masks.add("selection", "raster")).toBe(true);

    expect(editor.appearance.masks.getPixels("raster")).toEqual({
      bounds: { height: 2, width: 3, x: 10, y: 10 },
      data: new Uint8ClampedArray(6).fill(255),
    });
    expect(editor.nodes.get("raster").mask.outside).toBe(0);
    expect(editor.pixelSelection.getMask()).toBeNull();
    expect(editor.appearance.masks.canAdd("selection", "raster")).toBe(false);

    editor.history.undo();

    expect(editor.nodes.get("raster").mask).toBeUndefined();
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 2,
      width: 3,
      x: 30,
      y: 20,
    });
  });

  test("a selection survives the round trip through a mask", () => {
    const { editor } = createPixelScene({ rasterBox: RASTER_BOX });
    editor.pixelSelection.selectEllipse({ height: 9, width: 13, x: 28, y: 17 });
    const selected = editor.pixelSelection.getMask();

    editor.appearance.masks.add("selection", "raster");
    editor.pixelSelection.loadMask("raster");

    expect(editor.pixelSelection.getMask()).toEqual(selected);
  });
});
