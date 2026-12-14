import { describe, expect, test } from "bun:test";
import {
  type AgentHost,
  createLocalAgentSession,
  handleToolCall,
} from "@punchpress/agent";
import { Editor } from "@punchpress/engine";

const agent = { id: "codex-1", name: "Codex" };

const setup = () => {
  const editor = new Editor();
  const host: AgentHost = {
    exportFrame: async () => ({ location: "memory" }),
    getSession: (identity) => createLocalAgentSession(editor, identity),
    renderFrame: async () => ({
      height: 1,
      png: new Uint8Array([1]),
      width: 1,
    }),
  };
  const call = async (name: string, args: unknown = {}) => {
    const result = await handleToolCall(host, agent, { args, name });
    const text = result.content.find((part) => part.type === "text")?.text;
    return result.isError
      ? { error: text, value: null }
      : { error: undefined, value: JSON.parse(text ?? "null") };
  };
  return { call, editor };
};

describe("agent comment tools", () => {
  test("the agent reads the person's thread, works it to fixed, and cannot resolve it", async () => {
    const { call, editor } = setup();
    const threadId = editor.collaboration.postComment(
      { type: "point", x: 40, y: 60 },
      "Make the title bigger"
    );

    const open = await call("read_comments");
    expect(open.value).toHaveLength(1);
    expect(open.value[0].status).toBe("open");
    expect(open.value[0].comments.map((comment) => comment.body)).toEqual([
      "Make the title bigger",
    ]);

    const number = open.value[0].number;
    await call("answer_comment", { number, status: "fixing" });
    expect((await call("read_comments")).value[0].status).toBe("fixing");

    const fixed = await call("answer_comment", {
      number,
      reply: "Bumped it to 420 px.",
      status: "fixed",
    });
    expect(fixed.value.thread.status).toBe("fixed");
    expect(
      fixed.value.thread.comments.map((comment) => [
        comment.body,
        comment.isAgent,
      ])
    ).toEqual([
      ["Make the title bigger", false],
      ["Bumped it to 420 px.", true],
    ]);
    expect(editor.history.getNumUndos()).toBe(0);

    editor.collaboration.resolveThread(threadId);
    expect((await call("read_comments")).value).toEqual([]);
    expect(
      (await call("answer_comment", { number, reply: "One more thing" })).error
    ).toBe("Refused: thread_resolved.");
    expect(
      (await call("answer_comment", { number, status: "resolved" })).error
    ).toContain("status");
  });

  test("write_comment pins a new thread the person sees", async () => {
    const { call, editor } = setup();

    const written = await call("write_comment", {
      target: { x: 10, y: 20 },
      text: "Is this the right blue?",
    });
    expect(written.value.number).toBe(1);

    const [thread] = (await call("read_comments")).value;
    expect(thread.comments[0]).toMatchObject({
      authorName: "Codex",
      body: "Is this the right blue?",
      isAgent: true,
    });
    expect(editor.document.isDirty).toBe(true);
    expect(
      (await call("write_comment", { target: { nodeId: "nope" }, text: "x" }))
        .error
    ).toBe("Refused: node_not_found.");
  });
});
