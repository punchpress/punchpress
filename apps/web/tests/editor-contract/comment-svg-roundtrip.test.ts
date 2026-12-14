import { expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";

const reopen = async (editor: Editor) => {
  const reopened = new Editor();
  await reopened.document.loadSvg(await editor.document.saveSvgAsync());
  return reopened;
};

const describeThreads = (editor: Editor) =>
  editor.collaboration.getCommentThreads().map((thread) => ({
    anchor: thread.anchor,
    comments: editor.collaboration
      .getThreadComments(thread.id)
      .map((c) => c.body),
    number: thread.number,
    resolved: Boolean(thread.resolved),
    work: thread.work?.status ?? null,
  }));

test("comments save into the SVG document, reopen equal, and never reuse a number", async () => {
  const editor = new Editor();
  editor.nodes.insert([{ ...createDefaultShapeNode(), id: "shape" }]);
  editor.document.markSaved();

  const first = editor.collaboration.postComment(
    { isPrecise: false, shapeId: "shape", type: "shape", x: 0.5, y: 0.5 },
    "Make it red"
  );

  expect(editor.document.isDirty).toBe(true);

  editor.collaboration.postComment({ threadId: first }, "And bigger");
  editor.collaboration.setThreadWork(first, "fixing", "agent:cape");
  const second = editor.collaboration.postComment(
    { type: "point", x: 10, y: 20 },
    "Typo"
  );
  editor.collaboration.resolveThread(second);
  const third = editor.collaboration.postComment(
    { h: 40, type: "region", w: 30, x: 0, y: 0 },
    "Crop here"
  );
  editor.collaboration.deleteThread(third);

  const reopened = await reopen(editor);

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
  expect(reopened.document.isDirty).toBe(false);

  const next = reopened.collaboration.postComment(
    { type: "point", x: 0, y: 0 },
    "New"
  );
  expect(reopened.store.get(next)).toMatchObject({ number: 4 });
});
