import { expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

test("a remote delete of the text being edited ends the edit's history step", () => {
  const editor = new Editor();
  editor.addTextNode({ x: 320, y: 240 });
  const textId = editor.editingNodeId as string;

  expect(editor.hasOpenHistoryStep).toBe(true);

  editor.store.mergeRemoteChanges(() => {
    editor.store.remove([textId]);
  });

  expect(editor.editingNodeId).toBe(null);
  expect(editor.hasOpenHistoryStep).toBe(false);

  editor.addShapeNode({ x: 100, y: 100 }, "ellipse");
  const shapeId = editor.selectedNodeId as string;
  editor.undo();

  expect(editor.getNode(shapeId)).toBe(null);
});
