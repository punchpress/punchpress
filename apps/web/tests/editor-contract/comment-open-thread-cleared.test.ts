import { describe, expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";

// A 280×180 shape centred on (2250, 2700).
const createEditorWithShape = () => {
  const editor = new Editor();
  editor.nodes.insert([{ ...createDefaultShapeNode(), id: "shape" }]);
  return editor;
};

const openNewThread = (editor: Editor) => {
  const threadId = editor.collaboration.postComment(
    { type: "point", x: 10, y: 20 },
    "Too dark"
  );
  editor.collaboration.openThread(threadId);
  return threadId;
};

describe("open comment UI follows the records", () => {
  test("deleting the open thread closes it and drops its comments from reads", () => {
    const editor = new Editor();
    const threadId = openNewThread(editor);
    editor.collaboration.postComment({ threadId }, "Agreed");

    editor.collaboration.deleteThread(threadId);

    expect(editor.getState().comments.openThreadId).toBeNull();
    expect(editor.collaboration.getThreadComments(threadId)).toEqual([]);
    expect(editor.collaboration.getCommentThreads()).toEqual([]);
  });

  test("deleting the open thread's last comment closes it", () => {
    const editor = new Editor();
    const threadId = openNewThread(editor);
    const [comment] = editor.collaboration.getThreadComments(threadId);

    editor.collaboration.deleteComment(comment.id);

    expect(editor.getState().comments.openThreadId).toBeNull();
  });

  test("a remote delete of the open thread closes it", () => {
    const editor = new Editor();
    const threadId = openNewThread(editor);
    const thread = editor.store.get(threadId);

    editor.store.mergeRemoteChanges(() => {
      editor.store.put([{ ...thread, isDeleted: true }]);
    });

    expect(editor.getState().comments.openThreadId).toBeNull();
  });

  test("deleting a pending composer's layer drops the composer", () => {
    const editor = createEditorWithShape();
    editor.collaboration.startComment({
      isPrecise: false,
      shapeId: "shape",
      type: "shape",
      x: 1,
      y: 0,
    });

    editor.selection.select("shape");
    editor.nodes.deleteSelected();

    expect(editor.getState().comments.pending).toBeNull();
  });

  test("a composer on open canvas survives unrelated layer edits", () => {
    const editor = createEditorWithShape();
    const anchor = { type: "point" as const, x: 5, y: 5 };
    editor.collaboration.startComment(anchor);

    editor.selection.select("shape");
    editor.nodes.deleteSelected();

    expect(editor.getState().comments.pending).toEqual({ anchor });
  });

  test("the comment revision moves with comment records, not layer edits", () => {
    const editor = createEditorWithShape();
    const before = editor.getState().comments.revision;

    editor.nodes.updateMany(["shape"], (node) => ({
      ...node,
      transform: { ...node.transform, x: node.transform.x + 10 },
    }));

    expect(editor.getState().comments.revision).toBe(before);

    editor.collaboration.postComment({ type: "point", x: 0, y: 0 }, "Hello");

    expect(editor.getState().comments.revision).toBe(before + 1);
  });
});
