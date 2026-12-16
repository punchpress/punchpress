import { expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";

const overlappingShapes = (shape: "ellipse" | "polygon", cornerRadius = 0) => {
  const editor = new Editor();
  const transform = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };
  editor.getState().loadNodes([
    {
      ...createDefaultShapeNode("polygon"),
      height: 310,
      id: "back",
      transform,
      width: 310,
    },
    {
      ...createDefaultShapeNode(shape),
      cornerRadius,
      height: 200,
      id: "front",
      transform,
      width: 200,
    },
  ]);
  return editor;
};

test("clicking inside the curved edge of a circle selects it over the layer behind", () => {
  const editor = overlappingShapes("ellipse");
  expect(editor.selection.getNodeIdAtPoint({ x: 60, y: 60 })).toBe("front");
  expect(editor.selection.getNodeIdAtPoint({ x: 78, y: 78 })).toBe("back");
});

test("a rounded corner reveals the layer behind only outside its curve", () => {
  const editor = overlappingShapes("polygon", 80);
  expect(editor.selection.getNodeIdAtPoint({ x: 70, y: 70 })).toBe("front");
  expect(editor.selection.getNodeIdAtPoint({ x: 90, y: 90 })).toBe("back");
});
