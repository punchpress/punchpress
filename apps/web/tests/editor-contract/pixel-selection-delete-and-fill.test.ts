import { describe, expect, test } from "bun:test";
import { createPixelScene, pressKey, settle } from "./pixel-selection-scene";

const SELECTION = { height: 40, width: 30, x: 10, y: 20 };

describe("Pixel Selection delete and fill", () => {
  test("Delete clears the selected pixels as one undo step", async () => {
    const { editor, log } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);
    const stepsBefore = editor.history.getNumUndos();

    pressKey(editor, "Backspace");
    await settle();

    expect(log.masks).toEqual([
      { operation: "clear", rect: SELECTION, targetId: "raster" },
    ]);
    expect(editor.nodes.get("raster")).not.toBeNull();
    expect(editor.history.getNumUndos()).toBe(stepsBefore + 1);

    editor.history.undo();
    expect(log.undo).toBe(1);
    expect(editor.pixelSelection.getMask()?.rect).toEqual(SELECTION);
  });

  test("Delete under a selection never deletes a non-Raster layer", async () => {
    const { editor, log } = createPixelScene();
    editor.getState().insertNodes([
      {
        id: "empty",
        name: "Layer 2",
        opacity: 1,
        parentId: "frame",
        type: "empty",
        visible: true,
      },
    ]);
    editor.selection.select("empty");
    editor.pixelSelection.selectRect(SELECTION);

    pressKey(editor, "Delete");
    await settle();

    expect(editor.nodes.get("empty")?.type).toBe("empty");
    expect(log.masks).toEqual([]);
  });

  test("Option-Delete fills with the brush color and grows a tight Frame child", async () => {
    const { editor, log } = createPixelScene({
      rasterBox: { height: 40, width: 50, x: 50, y: 30 },
    });
    editor.tools.setBrushSettings({ color: "#ff0000" }, "brush");
    editor.pixelSelection.selectRect({ height: 60, width: 100, x: 0, y: 0 });

    pressKey(editor, "Backspace", { altKey: true });
    await settle();

    expect(log.masks[0]?.operation).toEqual({
      fill: "#FF0000",
      opacity: 1,
      preserveTransparency: false,
    });
    const grown = editor.nodes.get("raster");
    expect({
      height: grown.height,
      width: grown.width,
      x: grown.transform.x,
      y: grown.transform.y,
    }).toEqual({ height: 70, width: 100, x: 100, y: 50 });

    editor.history.undo();
    const restored = editor.nodes.get("raster");
    expect([restored.width, restored.height, restored.transform.x]).toEqual([
      50, 40, 150,
    ]);
  });

  test("Shift-Delete opens the Fill dialog instead of clearing", () => {
    const { editor, log } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);

    pressKey(editor, "Backspace", { shiftKey: true });

    expect(editor.pixelSelection.dialog).toBe("fill");
    expect(log.masks).toEqual([]);
  });
});
