import { expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const setup = () => {
  const editor = new Editor();
  editor.nodes.addText({ x: 200, y: 250 });
  editor.tools.textEditing.setText("first");
  editor.tools.textEditing.finalize();
  const id = editor.selection.id;
  if (!id) throw new Error("Missing text layer");
  editor.history.reset();
  return { editor, id };
};

test("typing and backspacing to the original text leaves the previous move as the next undo", () => {
  const { editor, id } = setup();
  const before = editor.nodes.get(id);
  editor.selection.transform.moveBy({ x: 60, y: 20 });
  const moved = editor.nodes.get(id);
  expect(moved).not.toEqual(before);
  const edit = editor.tools.textEditing;
  edit.start(moved);
  edit.setText("firstx");
  edit.setText("first");
  edit.finalize();

  expect(editor.history.undo()).toBe(true);
  expect(editor.nodes.get(id)).toEqual(before);
  expect(editor.history.canUndo).toBe(false);
  expect(editor.history.redo()).toBe(true);
  expect(editor.nodes.get(id)).toEqual(moved);
});

test("a no-op text edit preserves redo, a committed change replaces it", () => {
  const { editor, id } = setup();
  editor.selection.transform.moveBy({ x: 60, y: 20 });
  const moved = editor.nodes.get(id);
  editor.history.undo();
  const edit = editor.tools.textEditing;
  edit.start(editor.nodes.get(id));
  edit.setText("firstx");
  edit.setText("first");
  edit.finalize();
  expect(editor.history.redo()).toBe(true);
  expect(editor.nodes.get(id)).toEqual(moved);
  editor.history.undo();
  edit.start(editor.nodes.get(id));
  edit.setText("second");
  edit.finalize();
  expect(editor.history.canRedo).toBe(false);
  expect(editor.history.undo()).toBe(true);
  expect(editor.nodes.get(id)?.text).toBe("first");
});

test("canceling a text replacement restores character adjustments and leaves redo available", () => {
  const { editor, id } = setup();
  editor.nodes.update(id, { characterStyles: [{ kerning: 20 }] });
  editor.history.reset();
  const original = editor.nodes.get(id);
  editor.selection.transform.moveBy({ x: 60, y: 20 });
  editor.history.undo();
  const edit = editor.tools.textEditing;
  edit.start(editor.nodes.get(id));
  edit.setText("other");
  edit.cancel();
  expect(editor.nodes.get(id)).toEqual(original);
  expect(editor.history.canUndo).toBe(false);
  expect(editor.history.canRedo).toBe(true);
});
