import { describe, expect, test } from "bun:test";
import {
  type AgentHost,
  createLocalAgentSession,
  handleToolCall,
} from "@punchpress/agent";
import { Editor } from "@punchpress/engine";

const agent = { id: "codex-1", name: "Codex" };
const PNG_2x1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGP4z8DwHwyhDAA/2wX7+K0jZQAAAABJRU5ErkJggg==";

const setup = () => {
  const editor = new Editor();
  const host: AgentHost = {
    exportFrame: async () => ({ location: "memory" }),
    getSession: (identity) => createLocalAgentSession(editor, identity),
    renderFrame: async (_editor, { scale }) => ({
      height: 1,
      png: new Uint8Array([1]),
      width: scale,
    }),
  };
  const call = async (name: string, args: unknown = {}) => {
    const result = await handleToolCall(host, agent, { args, name });
    const text = result.content.find((part) => part.type === "text");
    return {
      error: result.isError ? text?.text : undefined,
      value: result.isError ? null : JSON.parse(text?.text ?? "null"),
    };
  };
  return { call, editor };
};

describe("agent edit", () => {
  test("one batch builds a frame with text, a shape, and an image, addressed by its own ids", async () => {
    const { call, editor } = setup();

    const { value } = await call("edit", {
      ops: [
        {
          op: "create",
          node: { type: "frame", id: "front", name: "Front", x: 1000, y: 0 },
        },
        {
          op: "create",
          node: {
            type: "text",
            id: "title",
            parentId: "front",
            text: "HELLO",
            x: 2250,
            y: 900,
            fontSize: 400,
            fill: "#ff0000",
          },
        },
        {
          op: "create",
          node: {
            type: "shape",
            id: "dot",
            parentId: "front",
            shape: "ellipse",
            width: 300,
            height: 300,
            x: 500,
            y: 500,
          },
        },
        {
          op: "place_image",
          id: "art",
          parentId: "front",
          source: { dataUrl: PNG_2x1 },
          x: 0,
          y: 0,
          width: 4500,
        },
      ],
    });

    expect(value.created.sort()).toEqual(["art", "dot", "front", "title"]);
    expect(editor.getNode("title").transform.x).toBe(3250);
    expect(editor.getNode("title").appearance.fills[0].paint.color).toBe(
      "#ff0000"
    );
    expect(editor.getNode("art").src.startsWith("data:image/png")).toBe(true);

    const [frame] = (await call("read_nodes", { frame: "front" })).value;
    expect(frame.type).toBe("frame");
    expect(frame.children.map((node) => node.id)).toEqual([
      "title",
      "dot",
      "art",
    ]);
    expect(frame.children[0]).toMatchObject({
      frameId: "front",
      origin: "center",
      x: 2250,
      y: 900,
    });
    expect(frame.children[2]).toMatchObject({
      bounds: { h: 2250, w: 4500, x: 0, y: 0 },
      height: 2250,
      origin: "top-left",
      pixelWidth: 2,
      width: 4500,
    });
  });

  test("resizing an image scales its display box and keeps its pixels", async () => {
    const { call, editor } = setup();
    await call("edit", {
      ops: [
        { op: "create", node: { type: "frame", id: "f" } },
        {
          op: "place_image",
          id: "art",
          source: { dataUrl: PNG_2x1 },
          width: 400,
        },
        { op: "update", id: "art", width: 1000 },
      ],
    });

    expect(editor.getNode("art")).toMatchObject({
      baseWidth: 1000,
      height: 200,
      pixelWidth: 2,
      width: 1000,
    });
  });

  test("agent writes stay off the person's undo history", async () => {
    const { call, editor } = setup();
    editor.addShapeNode({ x: 0, y: 0 }, "star");
    const personShapeId = editor.selectedNodeId;

    await call("edit", {
      ops: [{ op: "create", node: { type: "frame", id: "f" } }],
    });
    editor.undo();

    expect(editor.getNode(personShapeId)).toBeFalsy();
    expect(editor.getNode("f")).toBeTruthy();
    editor.redo();
    expect(editor.getNode(personShapeId)).toBeTruthy();
  });

  test("a failing op applies nothing and names its index", async () => {
    const { call, editor } = setup();
    const before = editor.store.getRecords();

    const { error } = await call("edit", {
      ops: [
        { op: "create", node: { type: "frame", id: "f" } },
        {
          op: "create",
          node: {
            type: "text",
            parentId: "f",
            text: "x",
            font: { family: "No Such Font" },
          },
        },
      ],
    });

    expect(error).toStartWith("Op 1: No font");
    expect(editor.store.getRecords()).toBe(before);
  });

  test("text warp is applied, and an out-of-range bend is refused", async () => {
    const { call } = setup();
    const text = (id: string, warp?: unknown) => ({
      op: "create",
      node: {
        type: "text",
        id,
        parentId: "f",
        text: "MADE BY AN AGENT",
        fontSize: 380,
        ...(warp ? { warp } : {}),
      },
    });
    const created = await call("edit", {
      ops: [
        { op: "create", node: { type: "frame", id: "f" } },
        text("flat"),
        text("arched", { kind: "arch", bend: -1.2 }),
      ],
    });
    expect(created.error).toBeUndefined();
    const [flat, arched] = (await call("read_nodes", { frame: "f" })).value[0]
      .children;
    expect(flat.warp).toEqual({ kind: "none" });

    expect(arched.warp).toEqual({ bend: -1.2, kind: "arch" });

    const { error } = await call("edit", {
      ops: [text("bad", { kind: "arch", bend: 5 })],
    });
    expect(error).toContain("arch bend must be between -2 and 2");
  });

  test("move without parentId reorders in place; delete tolerates overlapping ids", async () => {
    const { call, editor } = setup();
    const shape = (id: string) => ({
      op: "create",
      node: {
        type: "shape",
        id,
        parentId: "f",
        shape: "ellipse",
        width: 10,
        height: 10,
      },
    });
    await call("edit", {
      ops: [
        { op: "create", node: { type: "frame", id: "f" } },
        { op: "create", node: { type: "frame", id: "g" } },
        shape("a"),
        shape("b"),
        {
          op: "create",
          node: { type: "group", id: "grp", childIds: ["a", "b"] },
        },
      ],
    });

    const moved = await call("edit", {
      ops: [{ op: "move", ids: ["b"], index: 0 }],
    });
    expect(moved.error).toBeUndefined();
    expect(editor.getNode("b").parentId).toBe("grp");

    const deleted = await call("edit", {
      ops: [{ op: "delete", ids: ["f", "a"] }],
    });
    expect(deleted.value.deleted.sort()).toEqual(["a", "b", "f", "grp"]);
  });

  test("moving a frame carries its contents; reparenting keeps canvas position", async () => {
    const { call, editor } = setup();
    await call("edit", {
      ops: [
        { op: "create", node: { type: "frame", id: "a", x: 0 } },
        { op: "create", node: { type: "frame", id: "b", x: 6000 } },
        {
          op: "create",
          node: {
            type: "shape",
            id: "s",
            parentId: "a",
            shape: "polygon",
            width: 100,
            height: 100,
            x: 100,
            y: 100,
          },
        },
      ],
    });

    await call("edit", { ops: [{ op: "update", id: "a", x: 500 }] });
    expect(editor.getNode("s").transform.x).toBe(600);

    await call("edit", { ops: [{ op: "move", ids: ["s"], parentId: "b" }] });
    expect(editor.getNode("s")).toMatchObject({
      parentId: "b",
      transform: { x: 600, y: 100 },
    });

    const { error } = await call("edit", {
      ops: [{ op: "move", ids: ["a"], parentId: "b" }],
    });
    expect(error).toBe("Op 0: Frames stay at the root.");
  });

  test("working presence shows on touched frames, clears on finish, and never dirties the file", async () => {
    const { call, editor } = setup();
    await call("edit", {
      ops: [{ op: "create", node: { type: "frame", id: "f" } }],
    });
    editor.markDocumentSaved(editor.createDocumentSaveCheckpoint());

    await call("start_working", { nodeIds: ["f"] });
    expect((await call("read_document")).value.agentsWorking).toEqual([
      { name: "Codex", nodeIds: ["f"] },
    ]);
    expect(editor.isDirty).toBe(false);

    await call("finish_working");
    expect((await call("read_document")).value.agentsWorking).toEqual([]);
  });
});
