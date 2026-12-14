import { describe, expect, test } from "bun:test";
import { createPixelScene, pressKey, settle } from "./pixel-selection-scene";

describe("Color Range dialog", () => {
  test("OK without a sampled color does nothing", async () => {
    const { editor } = createPixelScene();
    const { colorRange } = editor.pixelSelection;

    colorRange.open();
    await settle();
    colorRange.update({ invert: true });

    expect(colorRange.canCommit).toBe(false);
    expect(colorRange.commit()).toBe(false);
    expect(colorRange.state?.status).toBe("ready");
    expect(editor.pixelSelection.current).toBeNull();
  });

  test("while it is open, editor shortcuts stay off the layers and Escape cancels", async () => {
    const { editor, log } = createPixelScene();
    const { colorRange } = editor.pixelSelection;
    editor.pixelSelection.selectRect({ height: 20, width: 20, x: 0, y: 0 });

    colorRange.open();
    await settle();
    pressKey(editor, "Backspace");
    pressKey(editor, "j", { metaKey: true });
    pressKey(editor, "d", { metaKey: true });
    await settle();

    expect(log.masks).toEqual([]);
    expect(editor.nodes.all.map((node) => node.id)).toEqual([
      "frame",
      "raster",
    ]);
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 20,
      width: 20,
      x: 0,
      y: 0,
    });

    pressKey(editor, "Escape");
    expect(colorRange.state).toBeNull();
  });
});
