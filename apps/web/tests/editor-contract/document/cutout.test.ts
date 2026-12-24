import { expect, test } from "bun:test";
import {
  createDefaultImageNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

const src =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const cutout = { height: 320, src: `${src}#cut`, width: 400 };

const setup = () => {
  const editor = new Editor();
  const image = {
    ...createDefaultImageNode({
      height: 160,
      name: "Dog.png",
      src,
      width: 200,
    }),
    baseHeight: 200,
    baseWidth: 260,
    baseX: -30,
    baseY: -20,
    blendMode: "multiply" as const,
    opacity: 0.8,
    transform: { rotation: 90, scaleX: 1.5, scaleY: 1, x: 120, y: 70 },
  };
  const upper = createDefaultShapeNode();
  editor.getState().loadNodes([image, upper]);
  editor.history.reset();
  return { editor, image, upper };
};

test("a cutout takes the place of a cropped, rotated image in one undo step", () => {
  const { editor, image, upper } = setup();
  expect(editor.document.images.applyCutout(image.id, cutout)).toBe(true);
  const [id] = editor.selection.ids;
  expect(editor.nodes.getChildIds("root")).toEqual([image.id, id, upper.id]);
  expect(editor.nodes.get(image.id)).toMatchObject({ src, visible: false });
  expect(editor.nodes.get(id)).toMatchObject({
    baseHeight: 160,
    baseWidth: 200,
    baseX: 0,
    baseY: 0,
    blendMode: "multiply",
    height: 160,
    name: "Dog · Cutout",
    opacity: 0.8,
    pixelHeight: 320,
    pixelWidth: 400,
    src: cutout.src,
    transform: image.transform,
    visible: true,
    width: 200,
  });
  expect(editor.nodes.getWorldBounds(id)).toEqual(
    editor.nodes.getWorldBounds(image.id)
  );
  expect(editor.history.undo()).toBe(true);
  expect(editor.nodes.all.map((node) => node.id)).toEqual([image.id, upper.id]);
  expect(editor.nodes.get(image.id)?.visible).toBe(true);
  expect(editor.history.undo()).toBe(false);
});

test("a cutout still finds its original after it moves, but not once the pair stops matching", () => {
  const { editor, image, upper } = setup();
  const { images } = editor.document;
  expect(images.getCutoutOriginal(image.id)).toBeNull();
  images.applyCutout(image.id, cutout);
  const [id] = editor.selection.ids;
  editor.nodes.updateMany([id], (node) => ({
    ...node,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 900, y: 900 },
  }));
  expect(images.getCutoutOriginal(id)?.id).toBe(image.id);
  expect(images.getCutoutOriginal(upper.id)).toBeNull();
  editor.nodes.updateMany([image.id], (node) => ({ ...node, visible: true }));
  expect(images.getCutoutOriginal(id)).toBeNull();
});

test("locked images and empty results change nothing", () => {
  const { editor, image } = setup();
  const { images } = editor.document;
  expect(images.applyCutout(image.id, { ...cutout, width: 0 })).toBe(false);
  editor.nodes.updateMany([image.id], (node) => ({ ...node, locked: true }));
  expect(images.applyCutout(image.id, cutout)).toBe(false);
  expect(editor.nodes.all).toHaveLength(2);
});
