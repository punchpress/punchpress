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
    return { error: result.isError ? text : undefined, text };
  };
  return { call, editor };
};

describe("agent option fields", () => {
  test("opacity, fill, and corner radius parse like the host's option panel", async () => {
    const { call, editor } = setup();

    await call("edit", {
      ops: [
        { node: { id: "f", type: "frame" }, op: "create" },
        {
          node: {
            cornerRadius: -20,
            fill: "rgb(255, 0, 0)",
            height: 100,
            id: "s",
            opacity: 1.4,
            parentId: "f",
            shape: "polygon",
            type: "shape",
            width: 100,
          },
          op: "create",
        },
      ],
    });

    const shape = editor.getNode("s");
    expect([shape.opacity, shape.cornerRadius]).toEqual([1, 0]);
    expect(shape.appearance.fills[0].paint.color).toBe("#ff0000");

    const refused = await call("edit", {
      ops: [{ fill: "not a color", id: "s", op: "update" }],
    });
    expect(refused.error).toBe("Op 0: fill must be a CSS color.");

    const guide = await call("read_guide", { topic: "options" });
    expect(guide.text).toContain(
      "opacity: a number from 0 to 1 (0..1, shown as %)"
    );
  });
});
