import { describe, expect, test } from "bun:test";
import { createPixelScene, pressKey, settle } from "./pixel-selection-scene";

const SELECTION = { height: 40, width: 30, x: 10, y: 20 };

describe("Quick Mask pixel operations", () => {
  test("Delete, Fill, Layer via Copy/Cut, Crop, and Transform leave the Raster alone", async () => {
    const { editor, log } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);
    pressKey(editor, "q");

    pressKey(editor, "Backspace");
    pressKey(editor, "Backspace", { altKey: true });
    pressKey(editor, "j", { metaKey: true });
    pressKey(editor, "j", { metaKey: true, shiftKey: true });
    await settle();

    expect(log.masks).toEqual([]);
    expect(editor.nodes.all.map((node) => node.id)).toEqual([
      "frame",
      "raster",
    ]);
    expect(editor.pixelSelection.canRun("crop")).toBe(false);
    expect(editor.pixelSelection.crop()).toBe(false);
    expect(editor.pixelSelection.canRun("fill")).toBe(false);
    expect(editor.pixelSelection.transform.begin()).toBe(false);
    expect(await editor.pixelSelection.requestEdit("sky")).toBe("unavailable");
    expect(editor.pixelSelection.getMask()?.rect).toEqual(SELECTION);
  });

  test("Delete in Quick Mask with nothing selected keeps the layer", async () => {
    const { editor } = createPixelScene();
    pressKey(editor, "q");

    pressKey(editor, "Delete");
    await settle();

    expect(editor.nodes.get("raster")?.type).toBe("image");
  });

  test("leaving Quick Mask mid-stroke drops the stroke", () => {
    const { editor } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);
    pressKey(editor, "q");
    editor.tools.setBrushSettings(
      { color: "#000000", hardness: 1, size: 10, smoothing: 0 },
      "brush"
    );
    editor.tools.setActive("brush");
    const point = { x: 125, y: 90 };
    const session = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point,
    });

    pressKey(editor, "q");
    const steps = editor.history.getNumUndos();
    session?.complete({ dragDistancePx: 0, point });

    expect(session?.cancelOnEscape).toBe(true);
    expect(editor.history.getNumUndos()).toBe(steps);
    expect(editor.pixelSelection.getMask()?.rect).toEqual(SELECTION);
  });
});
