import { describe, expect, test } from "bun:test";
import { runSelectCommand } from "../../src/components/pixel-selection/select-commands";
import { getPixelSelectionCommandState } from "../../src/platform/desktop-menu/desktop-native-menu-state";
import { createPixelScene, pressKey, settle } from "./pixel-selection-scene";

describe("Select commands while another edit holds the canvas", () => {
  test("Select > All waits for Crop, Color Range, and Transform Selection", async () => {
    const { editor } = createPixelScene();
    const selectAllEnabled = () =>
      getPixelSelectionCommandState(editor)["select.all"];

    expect(selectAllEnabled()).toBe(true);

    editor.raster.startCrop("raster");
    expect(selectAllEnabled()).toBe(false);
    expect(runSelectCommand(editor, "select.all")).toBe(false);
    editor.raster.cancelCrop();

    editor.pixelSelection.colorRange.open();
    await settle();
    expect(selectAllEnabled()).toBe(false);
    editor.pixelSelection.colorRange.close();

    editor.pixelSelection.selectRect({ height: 10, width: 10, x: 0, y: 0 });
    editor.pixelSelection.transform.begin();
    expect(selectAllEnabled()).toBe(false);
    expect(runSelectCommand(editor, "select.all")).toBe(false);
    expect(editor.pixelSelection.getMask()?.rect).toEqual({
      height: 10,
      width: 10,
      x: 0,
      y: 0,
    });
  });

  test("Cmd+Shift+J without a Raster pixel selection does nothing", () => {
    const { editor } = createPixelScene();

    pressKey(editor, "j", { metaKey: true, shiftKey: true });

    expect(editor.nodes.all.map((node) => node.id)).toEqual([
      "frame",
      "raster",
    ]);
  });
});
