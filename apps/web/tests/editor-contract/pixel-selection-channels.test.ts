import { describe, expect, test } from "bun:test";
import { getMaskCoverage } from "@punchpress/engine";
import { createPixelScene } from "./pixel-selection-scene";

describe("Pixel Selection saved channels", () => {
  test("Save Selection survives an SVG document round trip and loads with Subtract", async () => {
    const { editor } = createPixelScene();
    editor.document.markSaved();
    editor.pixelSelection.selectRect({ height: 40, width: 30, x: 10, y: 20 });
    expect(editor.document.isDirty).toBe(false);

    const saved = await editor.pixelSelection.saveSelection();
    expect(saved?.name).toBe("Alpha 1");
    expect(editor.pixelSelection.getNextChannelName()).toBe("Alpha 2");
    expect(editor.document.isDirty).toBe(true);

    const svg = await editor.document.saveSvgAsync();
    const reopened = createPixelScene().editor;
    await reopened.document.loadSvg(svg);
    reopened.selection.select("raster");

    const [channel] = reopened.pixelSelection.getChannels();
    expect(channel).toEqual(saved);

    reopened.pixelSelection.selectAll();
    expect(
      await reopened.pixelSelection.loadSelection(channel.id, {
        mode: "subtract",
      })
    ).toBe(true);

    const mask = reopened.pixelSelection.getMask();
    expect([
      getMaskCoverage(mask, 5, 5),
      getMaskCoverage(mask, 15, 25),
      getMaskCoverage(mask, 39, 59),
      getMaskCoverage(mask, 40, 60),
    ]).toEqual([255, 0, 0, 255]);
  });

  test("Load Selection with Invert selects everything but the channel", async () => {
    const { editor } = createPixelScene();
    editor.pixelSelection.selectRect({ height: 100, width: 100, x: 0, y: 0 });
    const saved = await editor.pixelSelection.saveSelection("Left");
    editor.pixelSelection.deselect();

    await editor.pixelSelection.loadSelection(saved?.id ?? "", {
      invert: true,
    });

    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 100,
      width: 100,
      x: 100,
      y: 0,
    });

    expect(editor.pixelSelection.deleteChannel(saved?.id ?? "")).toBe(true);
    expect(editor.nodes.get("frame").selectionChannels).toBeUndefined();
  });
});
