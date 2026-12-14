import { expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";

// Workspace tabs re-render only when a dirty-state notification flips the
// value, so each transition must notify after `isDirty` has its final value.
test("dirty-state listeners observe edits, saves, undo, and redo", () => {
  const shape = createDefaultShapeNode("ellipse");
  const editor = new Editor();
  editor.document.load(createPunchFileFromNodes([shape]));
  editor.document.markSaved();

  const observed: boolean[] = [];
  const unsubscribe = editor.subscribeDirtyState(() => {
    observed.push(editor.document.isDirty);
  });
  const lastObserved = () => observed.at(-1);

  editor.nodes.updateMany([shape.id], (node) => ({ ...node, width: 321 }));
  expect(lastObserved()).toBe(true);

  editor.document.markSaved();
  expect(lastObserved()).toBe(false);

  editor.history.undo();
  expect(lastObserved()).toBe(true);

  editor.history.redo();
  expect(lastObserved()).toBe(false);

  unsubscribe();
  const count = observed.length;
  editor.nodes.updateMany([shape.id], (node) => ({ ...node, width: 123 }));
  expect(observed.length).toBe(count);
});

test("uncommitted gesture edits read as dirty until reverted", () => {
  const shape = createDefaultShapeNode("ellipse");
  const editor = new Editor();
  editor.document.load(createPunchFileFromNodes([shape]));
  editor.document.markSaved();

  const mark = editor.history.mark("scrub");
  editor.nodes.updateMany([shape.id], (node) => ({ ...node, width: 321 }));
  expect(editor.document.isDirty).toBe(true);

  editor.nodes.updateMany([shape.id], (node) => ({
    ...node,
    width: shape.width,
  }));
  expect(editor.document.isDirty).toBe(false);

  editor.history.commit(mark);
  expect(editor.document.isDirty).toBe(false);
});
