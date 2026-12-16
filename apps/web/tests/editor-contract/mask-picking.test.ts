import { expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";
import type { VectorMaskDocument } from "@punchpress/punch-schema";

const scene = (vectorMask?: VectorMaskDocument) => {
  const editor = new Editor();
  const shape = createDefaultShapeNode("polygon");
  const transform = { ...shape.transform, x: 300, y: 200 };
  editor.getState().loadNodes([
    { ...shape, id: "back", transform },
    { ...shape, id: "front", transform, vectorMask },
  ]);
  editor.selection.select("front");
  return editor;
};

const square = (size: number) => ({
  closed: true,
  segments: [
    { x: -size, y: -size },
    { x: size, y: -size },
    { x: size, y: size },
    { x: -size, y: size },
  ].map((point) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point,
    pointType: "corner" as const,
  })),
});

test("a layer mask passes clicks through clear pixels and picks feathered ink", async () => {
  const editor = scene();
  const masks = editor.appearance.masks;
  await masks.add({
    coverage: {
      data: new Uint8ClampedArray(400).fill(255),
      height: 20,
      matrix: { a: 1, b: 0, c: 0, d: 1, e: 290, f: 190 },
      width: 20,
    },
  });
  masks.edit("content");
  const pick = (x: number) => editor.selection.getNodeIdAtPoint({ x, y: 200 });

  expect(pick(300)).toBe("front");
  expect(pick(313)).toBe("back");
  masks.set({ feather: 10 });
  expect(pick(313)).toBe("front");
  expect(pick(355)).toBe("back");
  masks.invert();
  expect(pick(355)).toBe("front");
  masks.set({ feather: 0 });
  expect(pick(300)).toBe("back");
  masks.set({ density: 0.5 });
  expect(pick(300)).toBe("front");
});

test("vector mask holes, inversion and disabling change the picked layer", () => {
  const editor = scene({
    contours: [square(60), square(20)],
    density: 1,
    enabled: true,
    feather: 0,
    fillRule: "evenodd",
    invert: false,
    linked: true,
    placement: null,
  });
  const masks = editor.appearance.masks;
  const pick = (x: number) => editor.selection.getNodeIdAtPoint({ x, y: 200 });

  expect(pick(300)).toBe("back");
  expect(pick(335)).toBe("front");
  masks.setVector({ invert: true });
  expect(pick(300)).toBe("front");
  expect(pick(335)).toBe("back");
  masks.setVector({ feather: 8 });
  expect(pick(322)).toBe("front");
  expect(pick(335)).toBe("back");
  masks.setVector({ enabled: false });
  expect(pick(335)).toBe("front");
});

test("explicit mask view keeps fully hidden artwork accessible", async () => {
  const editor = scene();
  const masks = editor.appearance.masks;
  const point = { x: 300, y: 200 };
  await masks.add("hide");
  expect(editor.selection.getNodeIdAtPoint(point)).toBe("back");

  editor.selection.select("front");
  masks.view("front");
  expect(editor.selection.getNodeIdAtPoint(point)).toBe("front");
  expect(editor.selection.ids).toEqual(["front"]);
});
