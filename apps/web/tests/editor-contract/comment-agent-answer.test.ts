import { describe, expect, test } from "bun:test";
import {
  answerComment,
  createDefaultArtboardNode,
  createDefaultShapeNode,
  Editor,
  readComments,
  writeComment,
} from "@punchpress/engine";

const AGENT = "cape";

// An artboard at (0, 0) holding a shape; the person pins comment 1 on it.
const createReviewedEditor = () => {
  const editor = new Editor();
  editor.nodes.insert([
    { ...createDefaultArtboardNode(), id: "board", name: "Front" },
    { ...createDefaultShapeNode(), id: "shape", parentId: "board" },
  ]);
  const threadId = editor.collaboration.postComment(
    { isPrecise: false, shapeId: "shape", type: "shape", x: 0.5, y: 0.5 },
    "Make the star red"
  );
  return { editor, threadId };
};

describe("agent comment answers", () => {
  test("an agent moves a thread from fixing to fixed with a reply, and a person's reply reopens it", () => {
    const { editor, threadId } = createReviewedEditor();
    const sources: string[] = [];
    editor.store.listen(({ source }) => sources.push(source));

    expect(
      answerComment(editor, { agentName: AGENT, number: 1, status: "fixing" })
    ).toMatchObject({ ok: true, thread: { number: 1, status: "fixing" } });

    // Still on it: a person's follow-up keeps the claim.
    editor.collaboration.postComment({ threadId }, "Darker red please");
    expect(readComments(editor)[0].status).toBe("fixing");

    const fixed = answerComment(editor, {
      agentName: AGENT,
      reply: "  Done, set fill to #b00020.  ",
      status: "fixed",
      threadId: threadId.replace("comment-thread:", ""),
    });

    expect(fixed).toMatchObject({ ok: true, thread: { status: "fixed" } });
    expect(sources).toEqual(["remote", "user", "remote"]);
    expect(readComments(editor)).toEqual([]);

    const [thread] = readComments(editor, { status: "fixed" });
    expect(thread).toMatchObject({
      anchor: { isPrecise: false, nodeId: "shape", type: "node" },
      frame: { id: "board", name: "Front" },
      node: { id: "shape", type: "shape" },
      number: 1,
      threadId: threadId.replace("comment-thread:", ""),
    });
    expect(
      thread.comments.map(({ authorName, body, isAgent }) => ({
        authorName,
        body,
        isAgent,
      }))
    ).toEqual([
      { authorName: "You", body: "Make the star red", isAgent: false },
      { authorName: "You", body: "Darker red please", isAgent: false },
      { authorName: AGENT, body: "Done, set fill to #b00020.", isAgent: true },
    ]);

    editor.collaboration.postComment({ threadId }, "Still looks orange");
    expect(readComments(editor)[0].status).toBe("open");
  });

  test("agents are refused on resolved, deleted, missing threads and bad input", () => {
    const { editor, threadId } = createReviewedEditor();
    const answer = (input) =>
      answerComment(editor, { agentName: AGENT, ...input });

    expect(answer({ number: 9, status: "fixing" })).toEqual({
      ok: false,
      refusal: "thread_not_found",
    });
    expect(answer({ number: 1, reply: "   " })).toEqual({
      ok: false,
      refusal: "invalid_body",
    });
    expect(answer({ number: 1, reply: "x".repeat(4001) })).toEqual({
      ok: false,
      refusal: "invalid_body",
    });
    expect(answer({ number: 1, status: "resolved" })).toEqual({
      ok: false,
      refusal: "invalid_status",
    });

    editor.collaboration.resolveThread(threadId);
    expect(answer({ number: 1, reply: "Fixed" })).toEqual({
      ok: false,
      refusal: "thread_resolved",
    });

    editor.collaboration.reopenThread(threadId);
    editor.collaboration.deleteThread(threadId);
    expect(answer({ number: 1, reply: "Fixed" })).toEqual({
      ok: false,
      refusal: "thread_deleted",
    });
  });

  test("agents write threads in frame-local coordinates", () => {
    const { editor } = createReviewedEditor();
    editor.nodes.updateMany(["board"], (node) => ({
      ...node,
      transform: { ...node.transform, x: 1000, y: 500 },
    }));
    const write = (target) =>
      writeComment(editor, { agentName: AGENT, target, text: "Check this" });

    expect(write({ frameId: "board", x: 20, y: 30 })).toMatchObject({
      number: 2,
      ok: true,
    });
    expect(write({ frameId: "board", h: 50, w: 40, x: 5, y: 6 })).toMatchObject(
      {
        number: 3,
        ok: true,
      }
    );

    const threads = editor.collaboration.getCommentThreads();
    expect(threads[1].anchor).toEqual({ type: "point", x: 1020, y: 530 });
    expect(threads[2].anchor).toEqual({
      h: 50,
      type: "region",
      w: 40,
      x: 1005,
      y: 506,
    });
    expect(readComments(editor)[1].anchor).toEqual({
      frameId: "board",
      type: "point",
      x: 20,
      y: 30,
    });

    expect(write({ frameId: "nope", x: 0, y: 0 })).toEqual({
      ok: false,
      refusal: "frame_not_found",
    });
    expect(write({ frameId: "board", h: 0, w: 10, x: 0, y: 0 })).toEqual({
      ok: false,
      refusal: "invalid_region",
    });
    expect(write({ nodeId: "gone" })).toEqual({
      ok: false,
      refusal: "node_not_found",
    });
  });
});
