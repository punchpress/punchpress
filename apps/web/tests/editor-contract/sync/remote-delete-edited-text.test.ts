import { expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

test("a remote delete of the text being edited ends the edit's history step", () => {
  const editor = new Editor();
  editor.nodes.addText({ x: 320, y: 240 });
  const textId = editor.tools.textEditing.nodeId as string;

  expect(editor.history.hasOpenStep).toBe(true);

  editor.store.mergeRemoteChanges(() => {
    editor.store.remove([textId]);
  });

  expect(editor.tools.textEditing.nodeId).toBe(null);
  expect(editor.history.hasOpenStep).toBe(false);

  editor.nodes.addShape({ x: 100, y: 100 }, "ellipse");
  const shapeId = editor.selection.id as string;
  editor.history.undo();

  expect(editor.nodes.get(shapeId)).toBe(null);
});
