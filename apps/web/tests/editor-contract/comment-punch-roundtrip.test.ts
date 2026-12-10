import { expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";
import {
  createPunchPackage,
  loadPunchPackageContents,
  punchSchema,
} from "@punchpress/punch-schema";

const reopen = (editor: Editor) => {
  const reopened = new Editor();
  reopened.loadDocument(
    loadPunchPackageContents(createPunchPackage(editor.serializeDocument()))
  );
  return reopened;
};

const describeThreads = (editor: Editor) =>
  editor.getCommentThreads().map((thread) => ({
    anchor: thread.anchor,
    comments: editor.getThreadComments(thread.id).map((c) => c.body),
    number: thread.number,
    resolved: Boolean(thread.resolved),
    work: thread.work?.status ?? null,
  }));

test("comments save into the .punch package, reopen equal, and never reuse a number", () => {
  const editor = new Editor();
  editor.insertNodes([{ ...createDefaultShapeNode(), id: "shape" }]);
  editor.markDocumentSaved();

  const first = editor.postComment(
    { isPrecise: false, shapeId: "shape", type: "shape", x: 0.5, y: 0.5 },
    "Make it red"
  );

  expect(editor.isDirty).toBe(true);

  editor.postComment({ threadId: first }, "And bigger");
  editor.setThreadWork(first, "fixing", "agent:cape");
  const second = editor.postComment({ type: "point", x: 10, y: 20 }, "Typo");
  editor.resolveThread(second);
  const third = editor.postComment(
    { h: 40, type: "region", w: 30, x: 0, y: 0 },
    "Crop here"
  );
  editor.deleteThread(third);

  const reopened = reopen(editor);

  expect(describeThreads(reopened)).toEqual([
    {
      anchor: {
        isPrecise: false,
        shapeId: "shape",
        type: "shape",
        x: 0.5,
        y: 0.5,
      },
      comments: ["Make it red", "And bigger"],
      number: 1,
      resolved: false,
      work: "fixing",
    },
    {
      anchor: { type: "point", x: 10, y: 20 },
      comments: ["Typo"],
      number: 2,
      resolved: true,
      work: null,
    },
  ]);
  expect(reopened.isDirty).toBe(false);

  const next = reopened.postComment({ type: "point", x: 0, y: 0 }, "New");
  expect(reopened.store.get(next)).toMatchObject({ number: 4 });
});

test("files saved before pin numbers get them in creation order", () => {
  const editor = new Editor();
  editor.postComment({ type: "point", x: 0, y: 0 }, "First");
  editor.postComment({ type: "point", x: 5, y: 5 }, "Second");
  const file = JSON.parse(editor.serializeDocument());
  // Reverse the creation order so numbering must follow `createdAt`.
  file.lanes.comments = file.lanes.comments.map((record) => {
    if (record.typeName !== "comment-thread") {
      return record;
    }

    const { number, work, ...legacy } = record;
    return { ...legacy, createdAt: number === 1 ? 200 : 100 };
  });

  file.schema = {
    ...punchSchema.serialize(),
    sequences: {
      ...punchSchema.serialize().sequences,
      "com.punchpress.comment-thread": 0,
    },
  };

  const reopened = new Editor();
  reopened.loadDocument(JSON.stringify(file));

  expect(
    reopened.getCommentThreads().map((thread) => ({
      body: reopened.getThreadComments(thread.id)[0].body,
      number: thread.number,
      work: thread.work,
    }))
  ).toEqual([
    { body: "Second", number: 1, work: null },
    { body: "First", number: 2, work: null },
  ]);
});
