import { expect, test } from "bun:test";
import {
  createDefaultGroupNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

const square = (id: string, parentId: string, x: number) => ({
  ...createDefaultShapeNode("polygon"),
  height: 100,
  id,
  parentId,
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 200 },
  width: 100,
});

const setup = () => {
  const editor = new Editor();
  editor
    .getState()
    .loadNodes([
      { ...createDefaultGroupNode(), id: "outer" },
      { ...createDefaultGroupNode(), id: "inner", parentId: "outer" },
      square("left", "inner", 200),
      square("right", "outer", 500),
    ]);
  editor.selection.select("outer");
  return editor;
};

test.each(["left", "inner"])("group bounds follow visibility of %s", (id) => {
  const { nodes, selection, history } = setup();
  expect(selection.getBounds()?.width).toBe(400);
  nodes.toggleVisibility(id);
  const visible = nodes.getWorldBounds("right");
  expect(selection.getBounds()).toEqual(visible);
  expect(nodes.getSelectionFrame("outer")?.bounds).toEqual(visible);
  expect(nodes.getSelectionTransformFrame()?.bounds).toEqual(visible);
  history.undo();
  expect(selection.getBounds()?.width).toBe(400);
});

test("hidden descendants rotate with the group around its visible center", () => {
  const { nodes, selection } = setup();
  nodes.toggleVisibility("inner");
  const session = selection.transform.beginRotate({ nodeId: "outer" });
  selection.transform.updateRotate(session, { deltaRotation: 90 });
  selection.transform.commitRotate(session);
  expect(nodes.get("right")?.transform).toMatchObject({ x: 500, y: 200 });
  nodes.toggleVisibility("inner");
  expect(nodes.get("left")?.transform).toMatchObject({ x: 500, y: -100 });
});
