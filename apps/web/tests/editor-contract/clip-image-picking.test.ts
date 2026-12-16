import { expect, test } from "bun:test";
import {
  createDefaultImageNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";
import { encodePngDataUrl } from "../e2e/helpers/png";

const scene = (clipped: boolean) => {
  const editor = new Editor();
  const src = encodePngDataUrl(2, 1, (x) => [0, 0, 0, x ? 128 : 0]);
  const shape = createDefaultShapeNode("polygon");
  const transform = { ...shape.transform, x: 300, y: 200 };
  editor.getState().loadNodes([
    { ...shape, id: "back", transform },
    {
      ...createDefaultImageNode({ height: 100, src, width: 200 }),
      id: "base",
      transform: { ...transform, rotation: 90, x: 200, y: 150 },
    },
    ...(clipped ? [{ ...shape, clipped, id: "top", transform }] : []),
  ]);
  return editor;
};

test("a rotated clipping base exposes lower artwork only at fully clear pixels", () => {
  const { selection } = scene(true);
  expect(selection.getNodeIdAtPoint({ x: 300, y: 250 })).toBe("top");
  expect(selection.getNodeIdAtPoint({ x: 300, y: 150 })).toBe("back");
});

test("an ordinary image stays selectable across transparent pixels", () => {
  const { selection } = scene(false);
  expect(selection.getNodeIdAtPoint({ x: 300, y: 150 })).toBe("base");
});
