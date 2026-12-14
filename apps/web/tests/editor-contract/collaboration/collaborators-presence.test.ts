import { afterEach, describe, expect, jest, test } from "bun:test";
import {
  type AgentHost,
  createLocalAgentSession,
  handleToolCall,
} from "@punchpress/agent";
import { Editor } from "@punchpress/engine";

const agent = { color: "#7B66DC", id: "codex-1", name: "Codex" };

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
  const call = (name: string, args: unknown = {}) =>
    handleToolCall(host, agent, { args, name });
  return { call, editor };
};

const ellipse = (id: string, x: number, y: number) => ({
  op: "create",
  node: {
    type: "shape",
    id,
    parentId: "front",
    shape: "ellipse",
    width: 200,
    height: 200,
    x,
    y,
  },
});

// Frame at world (1000, 0), 2000 x 1000: center (2000, 500). Shapes sit by
// their center in frame-local px.
const frameWithShapes = {
  ops: [
    {
      op: "create",
      node: {
        type: "frame",
        id: "front",
        x: 1000,
        y: 0,
        width: 2000,
        height: 1000,
      },
    },
    ellipse("dot", 500, 500),
    ellipse("ring", 1500, 300),
  ],
};

describe("collaborators presence", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test("an agent edit walks its cursor over the touched nodes, stays off undo, and finish_working clears it", async () => {
    jest.useFakeTimers();
    const { call, editor } = setup();
    editor.nodes.addShape({ x: 0, y: 0 }, "star");
    const personShapeId = editor.selection.id;

    await call("edit", frameWithShapes);
    expect(editor.collaboration.getCollaborators()).toMatchObject([
      { cursor: { x: 2000, y: 500 }, selectedNodeIds: ["front"] },
    ]);

    jest.advanceTimersByTime(600);
    expect(editor.collaboration.getCollaborators()).toEqual([
      {
        color: "#7B66DC",
        cursor: { x: 2500, y: 300 },
        id: "instance-presence:codex-1",
        kind: "agent",
        lastActivityTimestamp: expect.any(Number),
        meta: {},
        selectedNodeIds: ["ring"],
        typeName: "instance-presence",
        userId: "codex-1",
        userName: "Codex",
        workingNodeIds: ["front"],
      },
    ]);

    editor.history.undo();
    expect(editor.nodes.get(personShapeId)).toBeFalsy();
    expect(editor.nodes.get("ring")).toBeTruthy();

    await call("finish_working");
    expect(editor.collaboration.getCollaborators()).toEqual([]);
  });

  test("the walk skips nodes deleted before their stop, and a newer batch cancels it", async () => {
    jest.useFakeTimers();
    const { call, editor } = setup();

    await call("edit", frameWithShapes);
    editor.nodes.delete("dot");
    jest.advanceTimersByTime(350);
    expect(editor.collaboration.getCollaborators()[0]).toMatchObject({
      cursor: { x: 2500, y: 300 },
      selectedNodeIds: ["ring"],
    });

    await call("edit", {
      ops: [ellipse("a", 100, 100), ellipse("b", 1900, 900)],
    });
    await call("edit", { ops: [{ op: "update", id: "ring", x: 1000 }] });
    jest.advanceTimersByTime(350);
    expect(editor.collaboration.getCollaborators()[0]).toMatchObject({
      cursor: { x: 2000, y: 300 },
      selectedNodeIds: ["ring"],
    });
  });
});
