import { expect, test } from "bun:test";
import {
  Editor,
  createDefaultShapeNode,
  createDefaultGroupNode,
} from "@punchpress/engine";

const setup = () => {
  const editor = new Editor();
  editor
    .getState()
    .loadNodes(
      ["a", "b", "c", "d"].map((id) => ({ ...createDefaultShapeNode(), id }))
    );
  return editor;
};
test.each(["move", "duplicate"])(
  "canceling a %s drag restores a grouped child and a top-level layer",
  (mode) => {
    const editor = setup();
    editor.nodes.selectLayerRows(["a", "b"]);
    editor.nodes.group();
    editor.nodes.selectLayerRows(["a", "c"]);
    editor.history.reset();

    const drag = editor.selection.transform.beginDrag({
      duplicate: mode === "duplicate",
    });
    editor.selection.transform.updateDrag(drag, { delta: { x: 50, y: 25 } });
    expect(editor.selection.preview.drag).not.toBeNull();
    editor.selection.transform.endDrag(drag, { cancel: true });

    expect(editor.selection.ids).toEqual(["a", "c"]);
    expect(editor.nodes.activeLayerId).toBe("c");
    expect(editor.history.canUndo).toBe(false);
  }
);
test("moving a disjoint selection preserves stacking order in one undo", () => {
  const editor = setup();
  editor.nodes.selectLayerRows(["c", "a"]);
  editor.nodes.moveLayers({ activeId: "c", overId: "d", fraction: 0.2 });
  expect(editor.nodes.getChildIds()).toEqual(["b", "d", "a", "c"]);
  editor.history.undo();
  expect(editor.nodes.getChildIds()).toEqual(["a", "b", "c", "d"]);
});
test("moving selected folders keeps their selected children nested and rejects cycles", () => {
  const editor = setup();
  editor.getState().loadNodes([
    ...editor.nodes.all.map((n) =>
      n.id === "d" ? { ...n, parentId: "target" } : n
    ),
    ...["folder", "target"].map((id) => ({
      ...createDefaultGroupNode(),
      id,
    })),
  ]);
  editor.nodes.moveToParent("a", "folder", null);
  editor.nodes.selectLayerRows(["folder", "a", "b"]);
  expect(
    editor.nodes.getLayerDrop({ activeId: "b", overId: "a", fraction: 0.1 })
  ).toBeNull();
  editor.nodes.moveLayers({ activeId: "b", overId: "target", fraction: 0.5 });
  expect(editor.nodes.getChildIds("folder")).toEqual(["a"]);
  expect(editor.nodes.getChildIds("target")).toEqual(["d", "b", "folder"]);
});
test("visibility painting skips revisits, cancels and undoes whole strokes", () => {
  const editor = setup();
  editor.nodes.setLayersVisible(["b"], false);
  const visible = () =>
    editor.nodes.all.filter((n) => n.visible).map((n) => n.id);
  const brush = editor.nodes.beginVisibilityPaint("a");
  brush.paint(["b", "a", "c"]);
  brush.finish();
  expect(visible()).toEqual(["d"]);
  editor.history.undo();
  expect(visible()).toEqual(["a", "c", "d"]);
  const restore = editor.nodes.beginVisibilityPaint("b");
  restore.finish(true);
  expect(visible()).toEqual(["a", "c", "d"]);
});
test("locking a selection clears it and undoes together", () => {
  const editor = setup();
  editor.nodes.selectLayerRows(["a", "b"]);
  editor.nodes.lockLayers(editor.selection.ids);
  expect(editor.selection.ids).toEqual([]);
  expect(editor.nodes.isLocked("b")).toBe(true);
  editor.history.undo();
  expect(editor.nodes.isLocked("a")).toBe(false);
  expect(editor.nodes.isLocked("b")).toBe(false);
});
