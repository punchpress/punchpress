import { expect, test } from "bun:test";
import {
  createDefaultGroupNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

const clipScene = () => {
  const editor = new Editor();
  const shape = createDefaultShapeNode("polygon");
  const transform = { ...shape.transform, x: 0, y: 0 };
  const square = { ...shape, height: 240, transform, width: 240 };
  editor.getState().loadNodes([
    { ...square, id: "back" },
    { ...square, height: 100, id: "base", width: 100 },
    { ...square, clipped: true, id: "middle" },
    { ...createDefaultGroupNode(), clipped: true, id: "group" },
    { ...square, id: "child", parentId: "group" },
  ]);
  return editor;
};

test("a clipped group is only picked where its base paints", () => {
  const editor = clipScene();
  const center = { x: 0, y: 0 };
  const outside = { x: 80, y: 0 };

  expect(editor.selection.getNodeIdAtPoint(center)).toBe("child");
  expect(editor.selection.getNodeIdAtPoint(outside)).toBe("back");
  expect(editor.selection.getBoundsNodeIdAtPoint(outside)).toBe("back");
  editor.nodes.toggleLock("base");
  expect(editor.selection.getNodeIdAtPoint(center)).toBe("child");
});

test("hiding a clip base makes the whole stack click-through until undo", () => {
  const editor = clipScene();
  const point = { x: 0, y: 0 };
  editor.nodes.toggleVisibility("base");
  editor.selection.select("back");

  expect(editor.selection.getNodeIdAtPoint(point)).toBe("back");
  expect(editor.selection.clickInside(point)).toBe(false);
  expect(editor.selection.ids).toEqual(["back"]);
  editor.history.undo();
  expect(editor.selection.getNodeIdAtPoint(point)).toBe("child");
  editor.history.redo();
  expect(editor.selection.getBoundsNodeIdAtPoint(point)).toBe("back");
});
