import { expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
} from "@punchpress/engine";
import { createCanvas2dRasterRuntime } from "../../src/platform/raster/canvas2d-raster-runtime";
import { createFakeCanvasBrowser } from "./fake-canvas-browser";

const SAVED_SRC = "data:image/png;base64,saved";

const createScene = () => {
  const browser = createFakeCanvasBrowser();
  const decodes: string[] = [];
  const runtime = createCanvas2dRasterRuntime({
    ...browser.capabilities,
    decodeImage: (src) => {
      decodes.push(src);
      return browser.capabilities.decodeImage(src);
    },
  });
  const editor = new Editor({ rasterSurface: runtime });
  const frame = {
    ...createDefaultArtboardNode(),
    height: 100,
    id: "frame",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    width: 200,
  };
  const raster = {
    ...createDefaultImageNode({ height: 100, src: SAVED_SRC, width: 100 }),
    id: "raster",
    parentId: frame.id,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
  };

  editor.mount();
  editor.getState().loadNodes([frame, raster]);
  editor.selection.select(raster.id);
  editor.tools.setActive("brush");

  const paint = (x: number, y: number) =>
    editor.tools.current
      .onNodePointerDown({ node: editor.nodes.get(raster.id), point: { x, y } })
      ?.complete({ point: { x: x + 2, y } });
  const moveTo = (x: number) =>
    editor.nodes.update(raster.id, {
      transform: { ...editor.nodes.get(raster.id).transform, x },
    });

  return { browser, decodes, editor, moveTo, paint, raster, runtime };
};

test("a stroke after moving a Frame-child Raster lands under the pointer", async () => {
  const { editor, moveTo, paint, raster, runtime } = createScene();

  await paint(50, 50);
  moveTo(60);
  const commit = await paint(150, 50);
  const node = editor.nodes.get(raster.id);
  const geometry = runtime.getSurfaceGeometry(raster.id, {
    height: node.baseHeight ?? node.height,
    width: node.baseWidth ?? node.width,
    x: node.baseX ?? 0,
    y: node.baseY ?? 0,
  });
  const dirty = commit.dirtyRegion;
  const worldCenterX =
    node.transform.x + geometry.bounds.x + dirty.x + dirty.width / 2;

  expect(worldCenterX).toBeCloseTo(151, 0);

  editor.dispose();
});

test("a stroke after a move that resizes the surface keeps unsaved pixels", async () => {
  const { browser, decodes, editor, moveTo, paint, raster, runtime } =
    createScene();

  await paint(50, 50);
  const painted = runtime.getPresentation(raster.id)?.canvas;
  moveTo(150);
  await paint(160, 50);
  const extended = runtime.getPresentation(raster.id)?.canvas;

  expect(decodes).toEqual([SAVED_SRC]);
  expect(extended).not.toBe(painted);
  expect(browser.contexts.get(extended)?.drawImageCalls[0]?.[0]).toBe(painted);

  expect(editor.history.undo()).toBe(true);
  expect(runtime.getPresentation(raster.id)?.canvas).toBe(painted);
  expect(editor.history.redo()).toBe(true);
  expect(runtime.getPresentation(raster.id)?.canvas).toBe(extended);

  editor.dispose();
});

test("Crop keeps painted pixels resident and its undo restores the node exactly", async () => {
  const { browser, editor, paint, raster, runtime } = createScene();

  await paint(50, 50);
  const painted = runtime.getPresentation(raster.id)?.canvas;
  const beforeCrop = structuredClone(editor.nodes.get(raster.id));

  editor.tools.setActive("pointer");
  expect(editor.raster.startCrop()).toBe(true);
  editor.raster.updateCrop({ height: 60, width: 70, x: 10, y: 20 });
  expect(editor.raster.commitCrop()).toBe(true);

  expect(browser.encodes).toEqual([]);
  expect(runtime.getPresentation(raster.id)?.canvas).toBe(painted);
  expect(editor.history.undo()).toBe(true);
  expect(editor.nodes.get(raster.id)).toEqual(beforeCrop);

  editor.dispose();
});
