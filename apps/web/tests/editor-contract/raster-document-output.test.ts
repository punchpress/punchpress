import { expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultImageNode,
  Editor,
} from "@punchpress/engine";
import { createCanvas2dRasterRuntime } from "../../src/platform/raster/canvas2d-raster-runtime";
import { createFakeCanvasBrowser } from "./fake-canvas-browser";

const photo = "data:image/jpeg;base64,/9j/2Q==";
const bounds = { height: 180, width: 200, x: -30, y: -50 };
const sourceBounds = { height: 30, width: 40, x: 0, y: 0 };
const setup = async () => {
  const browser = createFakeCanvasBrowser();
  const encoded =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
  const runtime = createCanvas2dRasterRuntime({
    ...browser.capabilities,
    encodeCanvas: async () => encoded,
  });
  const editor = new Editor({ rasterSurface: runtime });
  const frame = { ...createDefaultArtboardNode(), width: 200, height: 180 };
  const node = {
    ...createDefaultImageNode({ width: 40, height: 30, src: photo }),
    mimeType: "image/jpeg" as const,
    parentId: frame.id,
    pixelWidth: 80,
    pixelHeight: 60,
    transform: { ...frame.transform, x: 30, y: 50 },
  };
  editor.getState().loadNodes([frame, node]);
  await runtime.ensureSurface({
    bounds,
    sourceBounds,
    id: node.id,
    src: photo,
    width: 400,
    height: 360,
  });
  return { editor, frame, node, runtime, encoded };
};

test("SVG, frame bundles and layer export retain a placed JPEG without baking the whole frame", async () => {
  const { editor, frame, node } = await setup();
  editor.nodes.update(node.id, { name: "Moved photo" });
  expect(await editor.document.saveSvgAsync()).toContain(photo);
  expect((await editor.document.exportLayers([frame.id])).svg).toContain(photo);
  expect(await editor.document.exportSelectedArtboardSvg(frame.id)).toContain(
    photo
  );
  const bundle = await editor.document.buildFrameExportBundleAsync([frame.id]);
  expect([...bundle.assets.values()].map((bytes) => bytes.toBase64())).toEqual([
    photo.split(",")[1],
  ]);
});

test("frame painting keeps the original pixels and the extended stroke without unused padding", async () => {
  const { editor, node, runtime, encoded } = await setup();
  const target = {
    bounds,
    id: node.id,
    pixelSize: { width: 400, height: 360 },
  };
  const settings = {
    angle: 0,
    angleJitter: 0,
    color: "#ff0000",
    flow: 1,
    hardness: 1,
    opacity: 1,
    roundness: 1,
    scatter: 0,
    seed: 1,
    size: 8,
    sizeJitter: 0,
    smoothing: 0,
    spacing: 0,
    tip: { kind: "round" as const },
  };
  const stroke = runtime
    .resolveSurface(target)!
    .beginStroke({ operation: "paint", settings, target });
  stroke.applyDabs([{ ...settings, center: { x: 60, y: 40 } }]);
  stroke.commit();
  const reopened = new Editor();
  await reopened.document.design.load(
    await editor.document.design.save("Painted")
  );
  const saved = reopened.nodes.get(node.id);
  if (saved?.type !== "image") throw new Error("Missing image");
  expect(saved.src).toBe(encoded);
  expect(saved.baseX).toBe(0);
  expect(saved.baseY).toBe(0);
  expect(saved.pixelWidth).toBeGreaterThan(120);
  expect(saved.pixelWidth).toBeLessThan(200);
  expect(saved.pixelHeight).toBeGreaterThan(80);
  expect(saved.pixelHeight).toBeLessThan(180);
});

test("saving a resized crop preserves the exact pixel dimensions of the backing Canvas", async () => {
  const { editor, node, runtime } = await setup();
  editor.selection.select(node.id);
  editor.raster.startCrop();
  editor.raster.updateCrop({ x: 3, y: 4, width: 31, height: 22 });
  expect(editor.raster.commitCrop()).toBe(true);
  editor.raster.setAspectRatioLocked(node.id, false);
  expect(await editor.raster.resize(node.id, { width: 15, height: 21 })).toBe(
    true
  );
  const canvas = runtime.getPresentation(node.id)?.canvas;
  if (!canvas) throw new Error("Missing resized canvas");

  const reopened = new Editor();
  await reopened.document.design.load(
    await editor.document.design.save("Cropped")
  );
  expect(reopened.nodes.get(node.id)).toMatchObject({
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
    width: 15,
    height: 21,
  });
});

test("the paintable area follows a crop through resize, Undo and reopen", async () => {
  const { editor, node } = await setup();
  editor.nodes.moveToParent(node.id, "root", null);
  editor.selection.select(node.id);
  editor.raster.startCrop();
  const crop = { x: 3, y: 4, width: 30, height: 20 };
  editor.raster.updateCrop(crop);
  expect(editor.raster.commitCrop()).toBe(true);
  editor.raster.setAspectRatioLocked(node.id, false);
  const size = { width: 60, height: 10 };
  await editor.raster.resize(node.id, size);
  const expected = { ...size, x: 0, y: 0 };
  expect(editor.raster.getWritableBounds(node.id)).toEqual(expected);

  editor.history.undo();
  expect(editor.raster.getWritableBounds(node.id)).toEqual({
    ...crop,
    x: 0,
    y: 0,
  });
  editor.history.redo();
  const reopened = new Editor();
  await reopened.document.design.load(
    await editor.document.design.save("Resized")
  );
  expect(reopened.raster.getWritableBounds(node.id)).toEqual(expected);
});

test("a fractional raster origin renders at the same position in SVG before and after reopen", async () => {
  const editor = new Editor();
  const node = createDefaultImageNode({ height: 136, width: 153, src: photo });
  editor.nodes.insert([
    { ...node, baseX: 0.004999999999999005, baseY: -3.0149999999999997 },
  ]);
  const image = async (doc: Editor) =>
    (await doc.document.saveSvgAsync()).match(/<image [^>]+>/)?.[0];
  const reopened = new Editor();
  await reopened.document.design.load(
    await editor.document.design.save("Fractional")
  );
  const before = await image(editor);
  expect(before).toContain('x="0.005"');
  expect(before).toContain('y="-3.015"');
  expect(await image(reopened)).toEqual(before);
});
