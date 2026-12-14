import { describe, expect, test } from "bun:test";
import { createPixelScene } from "./pixel-selection-scene";

const selectionOf = (mask) =>
  mask
    ? { height: mask.planeHeight, rect: mask.rect, width: mask.planeWidth }
    : null;

describe("Pixel Selection after its plane changes size", () => {
  test("Reselect after Crop restores the selection at the cropped origin", () => {
    const { editor } = createPixelScene();
    editor.pixelSelection.selectRect({ height: 30, width: 50, x: 120, y: 40 });

    expect(editor.pixelSelection.crop()).toBe(true);
    expect(editor.pixelSelection.reselect()).toBe(true);

    expect(selectionOf(editor.pixelSelection.getMask())).toEqual({
      height: 30,
      rect: { height: 30, width: 50, x: 0, y: 0 },
      width: 50,
    });
  });

  test("resizing the Frame hides the selection until Undo restores its size", () => {
    const { editor } = createPixelScene();
    editor.pixelSelection.selectRect({ height: 30, width: 50, x: 120, y: 40 });
    editor.pixelSelection.deselect();
    editor.pixelSelection.selectRect({ height: 10, width: 10, x: 0, y: 0 });

    editor.nodes.update("frame", { width: 150 });

    expect(editor.pixelSelection.getMask()).toBeNull();
    expect(editor.pixelSelection.isActive).toBe(false);
    expect(editor.pixelSelection.previous).toBeNull();
    expect(editor.pixelSelection.reselect()).toBe(false);

    editor.history.undo();

    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 10,
      width: 10,
      x: 0,
      y: 0,
    });
  });
});
