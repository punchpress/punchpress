import { describe, expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";
import {
  CommentThreadRecordType,
  DEFAULT_PAGE_ID,
} from "@punchpress/punch-schema";

const THREAD_ID = "comment-thread:pin";

// The anchor-lifecycle shape pp-comments builds: a pin on a deleted node
// falls back to a point anchor.
const createEditorWithPinnedShape = () => {
  const editor = new Editor();
  editor.nodes.insert([{ ...createDefaultShapeNode(), id: "shape" }]);
  editor.store.put([
    CommentThreadRecordType.create({
      anchor: {
        isPrecise: true,
        shapeId: "shape",
        type: "shape",
        x: 0.5,
        y: 0.5,
      },
      createdAt: 1,
      createdBy: "reviewer",
      id: THREAD_ID,
      number: 1,
      pageId: DEFAULT_PAGE_ID,
    }),
  ]);
  const completed: string[] = [];

  editor.store.sideEffects.registerAfterDeleteHandler("node", (node) => {
    const thread = editor.store.get(THREAD_ID) as any;

    if (thread?.anchor.type === "shape" && thread.anchor.shapeId === node.id) {
      editor.store.put([
        { ...thread, anchor: { type: "point", x: 10, y: 20 } },
      ]);
    }
  });
  editor.store.sideEffects.registerOperationCompleteHandler((source) => {
    completed.push(source);
  });

  return { completed, editor };
};

describe("store side effects", () => {
  test("an after-delete handler rewrites a comment in the same change", () => {
    const { completed, editor } = createEditorWithPinnedShape();
    const changes: string[][] = [];
    editor.store.listen(({ changes: diff }) =>
      changes.push([...Object.keys(diff.removed), ...Object.keys(diff.updated)])
    );

    editor.selection.select("shape");
    editor.nodes.deleteSelected();

    expect(editor.store.get(THREAD_ID)).toMatchObject({
      anchor: { type: "point", x: 10, y: 20 },
    });
    expect(changes).toEqual([["shape", THREAD_ID]]);
    expect(completed).toEqual(["user"]);

    editor.history.undo();

    expect(editor.nodes.get("shape")).not.toBeNull();
    expect((editor.store.get(THREAD_ID) as any).anchor.type).toBe("point");
  });

  test("a before-delete handler can keep a record", () => {
    const { editor } = createEditorWithPinnedShape();
    editor.store.sideEffects.registerBeforeDeleteHandler("node", () => false);

    editor.store.remove(["shape"]);

    expect(editor.nodes.get("shape")).not.toBeNull();
  });

  test("opening a document runs no handlers", () => {
    const { completed, editor } = createEditorWithPinnedShape();

    editor.document.load(new Editor().document.serialize());

    expect(editor.nodes.get("shape")).toBeNull();
    expect(completed).toEqual([]);
  });
});
