import { expect, test } from "bun:test";
import {
  createDefaultImageNode,
  createRasterOperationRecorder,
  Editor,
} from "@punchpress/engine";

const setup = () => {
  const surface = createRasterOperationRecorder();
  const editor = new Editor({
    rasterSurface: { resolveSurface: () => surface },
  });
  const image = createDefaultImageNode({ src: "data:image/png;base64,photo" });
  image.transform = { ...image.transform, x: 0, y: 0 };
  editor.getState().loadNodes([image]);
  editor.selection.select(image.id);
  editor.tools.setActive("brush");
  editor.history.reset();
  const press = (point: { x: number; y: number }, shiftKey = false) =>
    editor.tools.dispatchCanvasPointerDown({ event: { shiftKey }, point });

  return { editor, press, surface };
};

test("switching away from Brush cancels the held stroke through pointer release", async () => {
  const { editor, press, surface } = setup();
  const stroke = press({ x: 20, y: 20 });
  await stroke.ready;
  expect(editor.history.hasOpenStep).toBe(true);

  editor.tools.setActive("pointer");
  expect(editor.history.hasOpenStep).toBe(false);
  stroke.update({ point: { x: 60, y: 60 } });
  await stroke.complete({ point: { x: 80, y: 80 } });

  expect(surface.commits).toHaveLength(0);
  expect(editor.history.canUndo).toBe(false);
});

test("Shift-click joins the last completed stroke after a cancelled stroke receives pointer up", async () => {
  const { editor, press, surface } = setup();
  const start = { x: 20, y: 20 };
  await press(start).complete({ point: start });
  const cancelled = press({ x: 20, y: 70 });
  editor.raster.cancelStroke();
  await cancelled.complete({ point: { x: 90, y: 70 } });

  const end = { x: 100, y: 20 };
  await press(end, true).complete({ point: end });

  expect(surface.commits).toHaveLength(2);
  expect(surface.commits[1]?.dabs[0]?.center).toEqual(start);
});

test("switching tools discards a Quick Mask stroke before pointer release", async () => {
  const { editor, press } = setup();
  const selection = editor.pixelSelection;
  selection.selectAll();
  selection.toggleQuickMask();
  editor.tools.setBrushSettings({ color: "#000000" }, "brush");
  const original = selection.getMask();
  const stroke = press({ x: 40, y: 40 });
  expect(selection.quickMask.getOverlay()?.stroke).toBeTruthy();
  editor.tools.setActive("pointer");
  await stroke.complete({ point: { x: 90, y: 40 } });

  expect(selection.getMask()).toBe(original);
  expect(selection.quickMask.getOverlay()?.stroke).toBeNull();
});
