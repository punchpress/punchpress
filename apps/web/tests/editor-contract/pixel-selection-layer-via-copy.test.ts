import { describe, expect, test } from "bun:test";
import { createPixelScene, pressKey, settle } from "./pixel-selection-scene";

const SELECTION = { height: 40, width: 30, x: 10, y: 20 };

const getFrameChildren = (editor) =>
  editor.nodes.all
    .filter((node) => node.parentId === "frame")
    .map((node) => node.id);

const getPlacement = (node) => ({
  height: node.height,
  parentId: node.parentId,
  width: node.width,
  x: node.transform.x,
  y: node.transform.y,
});

describe("Pixel Selection layer via copy", () => {
  test("Cmd+J puts the selected pixels on a new Raster in place, above, in one step", async () => {
    const { editor, log } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);
    const stepsBefore = editor.history.getNumUndos();

    pressKey(editor, "j", { metaKey: true });
    await settle();

    const [, copyId] = getFrameChildren(editor);
    expect(getFrameChildren(editor)).toEqual(["raster", copyId]);
    expect(getPlacement(editor.nodes.get(copyId))).toEqual({
      height: 40,
      parentId: "frame",
      width: 30,
      x: 110,
      y: 70,
    });
    expect(editor.nodes.get(copyId).src).toBe("data:image/png;base64,cGl4ZWxz");
    expect(editor.nodes.activeLayerId).toBe(copyId);
    expect(editor.pixelSelection.getMask()).toBeNull();
    expect(log.masks).toEqual([]);
    expect(editor.history.getNumUndos()).toBe(stepsBefore + 1);

    editor.history.undo();
    expect(getFrameChildren(editor)).toEqual(["raster"]);
    editor.selection.select("raster");
    expect(editor.pixelSelection.getMask()?.rect).toEqual(SELECTION);
  });

  test("Cmd+Shift+J also clears the source pixels in the same step", async () => {
    const { editor, log } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);
    const stepsBefore = editor.history.getNumUndos();

    pressKey(editor, "j", { metaKey: true, shiftKey: true });
    await settle();

    expect(log.masks).toEqual([
      { operation: "clear", rect: SELECTION, targetId: "raster" },
    ]);
    expect(getFrameChildren(editor)).toHaveLength(2);
    expect(editor.history.getNumUndos()).toBe(stepsBefore + 1);

    editor.history.undo();
    expect(log.undo).toBe(1);
    expect(getFrameChildren(editor)).toEqual(["raster"]);
  });

  test("Cmd+J without a Pixel Selection still duplicates the layer", () => {
    const { editor } = createPixelScene();

    pressKey(editor, "j", { metaKey: true });

    expect(getFrameChildren(editor)).toHaveLength(2);
    expect(editor.nodes.get(getFrameChildren(editor)[1]).width).toBe(200);
  });

  test("copied pixels paste in place on their plane as a new Raster", async () => {
    const { editor } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);

    const content = await editor.pixelSelection.copy();
    editor.document.clipboard.paste(content);

    const [, pastedId] = getFrameChildren(editor);
    expect(content?.pixelPlaneId).toBe("frame");
    expect(getPlacement(editor.nodes.get(pastedId))).toEqual({
      height: 40,
      parentId: "frame",
      width: 30,
      x: 110,
      y: 70,
    });
  });

  test("Cut clears the selected pixels only once its clipboard write lands", async () => {
    const { editor, log } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);
    const stepsBefore = editor.history.getNumUndos();

    const cut = await editor.pixelSelection.cut();

    expect(cut?.content.pixelPlaneId).toBe("frame");
    expect(log.masks).toEqual([]);
    expect(cut?.commit()).toBe(true);
    expect(log.masks).toEqual([
      { operation: "clear", rect: SELECTION, targetId: "raster" },
    ]);
    expect(editor.history.getNumUndos()).toBe(stepsBefore + 1);
  });
});

describe("Image > Crop to the Pixel Selection", () => {
  test("resizes the Frame to the selection and keeps children in place", () => {
    const { editor } = createPixelScene();
    editor.pixelSelection.selectRect(SELECTION);
    const stepsBefore = editor.history.getNumUndos();

    expect(editor.pixelSelection.run("crop")).toBe(true);

    const frame = editor.nodes.get("frame");
    expect([frame.width, frame.height]).toEqual([30, 40]);
    expect([frame.transform.x, frame.transform.y]).toEqual([110, 70]);
    expect(editor.nodes.get("raster").transform).toMatchObject({
      x: 100,
      y: 50,
    });
    expect(editor.pixelSelection.getMask()).toBeNull();
    expect(editor.history.getNumUndos()).toBe(stepsBefore + 1);

    editor.history.undo();
    const restored = editor.nodes.get("frame");
    expect([restored.width, restored.height]).toEqual([200, 100]);
    expect(editor.pixelSelection.getMask()?.rect).toEqual(SELECTION);
  });
});
