import { expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
} from "@punchpress/engine";
import { createCanvas2dRasterRuntime } from "../../src/platform/raster/canvas2d-raster-runtime";
import { createFakeCanvasBrowser } from "./fake-canvas-browser";

const setup = async () => {
  const runtime = createCanvas2dRasterRuntime(
    createFakeCanvasBrowser().capabilities
  );
  const editor = new Editor({ rasterSurface: runtime });
  const frame = { ...createDefaultArtboardNode(), width: 200, height: 150 };
  frame.transform = { ...frame.transform, x: 0, y: 0 };
  const photo = {
    ...createDefaultImageNode({
      width: 100,
      height: 100,
      src: "data:image/png;base64,photo",
    }),
    parentId: frame.id,
    transform: { ...frame.transform, x: 25, y: 20 },
  };
  editor.getState().loadNodes([frame, photo]);
  editor.selection.select(frame.id);
  editor.tools.setActive("brush");
  editor.tools.setBrushSettings({ size: 8 }, "brush");
  editor.history.reset();
  await runtime.ensureSurface({
    id: photo.id,
    width: 100,
    height: 100,
    src: photo.src,
  });
  const point = { x: 50, y: 80 };
  const press = () => editor.tools.dispatchCanvasPointerDown({ point });
  return { editor, frame, photo, point, press };
};

test("cancelling a new paint layer keeps the Frame as the next stroke target", async () => {
  const { editor, frame, photo, point, press } = await setup();
  const stroke = press();
  await stroke.ready;
  expect(editor.nodes.all).toHaveLength(3);
  stroke.cancel();
  expect(editor.nodes.all.map((node) => node.id)).toEqual([frame.id, photo.id]);
  expect(editor.selection.ids).toEqual([frame.id]);
  expect(editor.nodes.activeLayerId).toBe(frame.id);

  await press().complete({ point });
  expect(editor.nodes.all).toHaveLength(3);
  expect(editor.nodes.activeLayerId).not.toBe(photo.id);
});

for (const target of ["frame", "photo"] as const) {
  test(`a stroke outside the selection on a ${target} leaves layers and redo intact`, async () => {
    const scene = await setup();
    const { editor, point, press } = scene;
    const id = scene[target].id;
    editor.selection.select(id);
    editor.pixelSelection.selectRect({ x: 10, y: 10, width: 80, height: 20 });
    editor.pixelSelection.invert();
    editor.history.undo();
    editor.document.markSaved();
    const steps = editor.history.getNumUndos();
    expect(editor.history.canRedo).toBe(true);

    await press().complete({ point });

    expect(editor.nodes.all).toHaveLength(2);
    expect(editor.nodes.activeLayerId).toBe(id);
    expect(editor.history.getNumUndos()).toBe(steps);
    expect(editor.history.canRedo).toBe(true);
    expect(editor.document.isDirty).toBe(false);
  });
}
