import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  Editor,
  getMaskCoverage,
} from "@punchpress/engine";

// A 200x100 Frame plane holding a hard 20x20 selection at (20, 20).
const createScene = () => {
  const editor = new Editor({
    rasterSurface: { resolveSurface: () => null },
  });
  const frame = {
    ...createDefaultArtboardNode(),
    height: 100,
    id: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    width: 200,
  };

  editor.getState().loadNodes([frame]);
  editor.selection.select(frame.id);
  editor.pixelSelection.selectRect({ height: 20, width: 20, x: 20, y: 20 });
  return editor;
};

const row = (editor: Editor, y: number, xs: number[]) =>
  xs.map((x) => getMaskCoverage(editor.pixelSelection.getMask(), x, y));

describe("Pixel Selection Modify", () => {
  test("expand grows the edge by whole pixels and rounds corners", () => {
    const editor = createScene();

    expect(editor.pixelSelection.expand(5)).toBe(true);
    expect(row(editor, 30, [14, 15, 44, 45])).toEqual([0, 255, 255, 0]);
    expect(row(editor, 15, [15, 30])).toEqual([0, 255]);

    editor.history.undo();
    expect(row(editor, 30, [15, 20])).toEqual([0, 255]);
  });

  test("contract shrinks the edge except where it touches the plane", () => {
    const editor = createScene();

    editor.pixelSelection.contract(5);
    expect(row(editor, 30, [24, 25, 34, 35])).toEqual([0, 255, 255, 0]);

    editor.pixelSelection.selectAll();
    editor.pixelSelection.contract(5);
    expect(row(editor, 0, [0, 199])).toEqual([255, 255]);

    editor.pixelSelection.contract(5, { applyAtCanvasBounds: true });
    expect(row(editor, 30, [4, 5, 194, 195])).toEqual([0, 255, 255, 0]);
  });

  test("border selects a soft ring centered on the edge", () => {
    const editor = createScene();

    editor.pixelSelection.border(10);
    expect(row(editor, 30, [5, 20, 30, 39, 55])).toEqual([0, 255, 0, 255, 0]);
  });

  test("smooth rounds a corner and keeps the body", () => {
    const editor = createScene();

    editor.pixelSelection.smooth(4);
    expect(row(editor, 20, [20, 30])).toEqual([0, 255]);
    expect(row(editor, 30, [30])).toEqual([255]);
  });

  test("feather softens the edge as one undo step", () => {
    const editor = createScene();

    editor.pixelSelection.feather(4);
    expect(row(editor, 30, [30])).toEqual([255]);
    expect(row(editor, 30, [20])[0]).toBeLessThan(255);
    expect(row(editor, 30, [18])[0]).toBeGreaterThan(0);

    editor.history.undo();
    expect(row(editor, 30, [18, 20])).toEqual([0, 255]);
  });

  test("a sub-pixel feather still softens the edge, more as it grows", () => {
    const editor = createScene();

    editor.pixelSelection.feather(0.5);
    expect(row(editor, 30, [18, 19, 20, 30])).toEqual([2, 34, 221, 255]);

    editor.history.undo();
    editor.pixelSelection.feather(0.9);
    expect(row(editor, 30, [18, 19, 20, 30])).toEqual([7, 59, 196, 255]);
  });
});
