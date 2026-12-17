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
    expect(editor.nodes.get("title").transform.x).toBe(3250);
    expect(editor.nodes.get("title").appearance.fills[0].paint.color).toBe(
      "#ff0000"
    );
    expect(editor.nodes.get("art").src.startsWith("data:image/png")).toBe(true);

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

    expect(editor.nodes.get("art")).toMatchObject({
      baseWidth: 1000,
      height: 200,
      pixelWidth: 2,
      width: 1000,
    });
  });

  test("agent writes stay off the person's undo history", async () => {
    const { call, editor } = setup();
    editor.nodes.addShape({ x: 0, y: 0 }, "star");
    const personShapeId = editor.selection.id;

    await call("edit", {
      ops: [{ op: "create", node: { type: "frame", id: "f" } }],
    });
    editor.history.undo();

    expect(editor.nodes.get(personShapeId)).toBeFalsy();
    expect(editor.nodes.get("f")).toBeTruthy();
    editor.history.redo();
    expect(editor.nodes.get(personShapeId)).toBeTruthy();
  });

  test("Undo preserves a local agent edit matching an earlier layer name", async () => {
    const { call, editor } = setup();
    editor.nodes.addShape({ x: 100, y: 140 }, "ellipse");
    const id = editor.selection.id!;
    const originalWidth = editor.nodes.get(id)?.width;
    editor.nodes.update(id, { name: "Sky", width: 301 });
    editor.nodes.update(id, { name: "Clouds" });
    const { error } = await call("edit", {
      ops: [{ op: "update", id, name: "Sky" }],
    });
    expect(error).toBeUndefined();
    expect(editor.nodes.get(id)?.name).toBe("Sky");
    editor.history.undo();
    editor.history.undo();
    expect(editor.nodes.get(id)?.name).toBe("Sky");
    expect(editor.nodes.get(id)?.width).toBe(originalWidth);
    editor.history.redo();
    editor.history.redo();
    expect(editor.nodes.get(id)).toMatchObject({ name: "Sky", width: 301 });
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
    expect(editor.nodes.get("b").parentId).toBe("grp");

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
    expect(editor.nodes.get("s").transform.x).toBe(600);

    await call("edit", { ops: [{ op: "move", ids: ["s"], parentId: "b" }] });
    expect(editor.nodes.get("s")).toMatchObject({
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
    editor.document.markSaved(editor.document.createSaveCheckpoint());

    await call("start_working", { nodeIds: ["f"] });
    expect((await call("read_document")).value.agentsWorking).toEqual([
      { name: "Codex", nodeIds: ["f"] },
    ]);
    expect(editor.document.isDirty).toBe(false);

    await call("finish_working");
    expect((await call("read_document")).value.agentsWorking).toEqual([]);
  });
});

describe("agent print artwork", () => {
  test("one editable warped title keeps its two shadows and outside stroke through a text change", async () => {
    const { call, editor } = setup();
    const effects = [
      { kind: "drop-shadow", x: -16, y: 52, color: "#ff5548" },
      { kind: "drop-shadow", x: -36, y: 94, color: "#bb3241", opacity: 0.8 },
    ];
    const { error } = await call("edit", {
      ops: [
        {
          op: "create",
          node: {
            type: "text",
            id: "title",
            text: "Mele",
            effects,
            warp: { kind: "slant", rise: -220 },
            outline: { width: 12, color: "#116655" },
          },
        },
        { op: "update", id: "title", text: "Kaliki", fill: "#fff1cb" },
      ],
    });
    expect(error).toBeUndefined();
    expect(editor.nodes.get("title")).toMatchObject({
      text: "Kaliki",
      effects: [
        { ...effects[0], blur: 0, enabled: true, opacity: 1 },
        effects[1],
      ],
      appearance: { strokes: [{ align: "outside", width: 12 }] },
    });
    await call("edit", {
      ops: [{ op: "update", id: "title", outline: null, effects: [] }],
    });
    expect(editor.nodes.get("title")).toMatchObject({
      effects: [],
      appearance: { strokes: [] },
    });
  });

  test("SVG paths stay editable in a frame created earlier in the batch", async () => {
    const { call, editor } = setup();
    const { error } = await call("edit", {
      ops: [
        { op: "create", node: { type: "frame", id: "shirt", x: 5000, y: 100 } },
        {
          op: "place_svg",
          parentId: "shirt",
          id: "leaf",
          x: 50,
          y: 60,
          svg: '<svg width="100" height="50"><g><path d="M0 0 Q50 50 100 0 Z"/></g></svg>',
        },
        { op: "update", id: "leaf", name: "Palm" },
      ],
    });
    expect(error).toBeUndefined();
    expect(editor.nodes.get("leaf")).toMatchObject({
      type: "group",
      name: "Palm",
      parentId: "shirt",
    });
    expect(editor.nodes.getWorldBounds("leaf")).toMatchObject({
      minX: 5050,
      minY: 160,
      maxX: 5150,
    });
    const path = Object.values(editor.store.getRecords()).find(
      (r) => r.typeName === "node" && r.type === "path"
    );
    if (!path) {
      throw new Error("Missing imported path");
    }
    await call("edit", {
      ops: [{ op: "update", id: path.id, fill: "#112233" }],
    });
    expect(editor.nodes.get(path.id).appearance.fills[0].paint.color).toBe(
      "#112233"
    );
  });

  test("a group shadow exports once as an SVG filter over native paths", async () => {
    const { call, editor } = setup();
    const { error } = await call("edit", {
      ops: [
        {
          op: "place_svg",
          id: "art",
          svg: '<svg width="80" height="60"><path d="M0 0 L80 0 L40 60Z"/></svg>',
        },
        {
          op: "create",
          node: {
            type: "group",
            childIds: ["art"],
            effects: [
              { kind: "drop-shadow", x: 12, y: 16, color: "#bb3241", blur: 10 },
            ],
          },
        },
      ],
    });
    expect(error).toBeUndefined();
    const svg = (await editor.document.export()).split("<metadata>")[0];
    expect(svg).toContain("<path");
    expect(svg.match(/<feOffset/g)).toHaveLength(1);
    expect(svg).toContain('stdDeviation="5"');
    expect(svg).not.toContain("<image");
  });

  test("invalid effects and lossy SVG imports fail atomically", async () => {
    const { call, editor } = setup();
    for (const op of [
      {
        op: "create",
        node: {
          type: "text",
          text: "test",
          effects: [{ kind: "drop-shadow", blur: -1 }],
        },
      },
      { op: "place_svg", svg: '<svg><circle r="5"/><foreignObject/></svg>' },
    ]) {
      const { error } = await call("edit", {
        ops: [{ op: "create", node: { type: "frame", id: "f" } }, op],
      });
      expect(error).toContain("Op 1");
      expect(editor.nodes.get("f")).toBeFalsy();
    }
  });
});

test("summary reads expose local ink without downloading path geometry", async () => {
  const { call } = setup();
  const { error } = await call("edit", {
    ops: [
      { op: "create", node: { type: "frame", id: "canvas", x: 900, y: 500 } },
      {
        op: "place_svg",
        parentId: "canvas",
        id: "symbol",
        svg: '<svg width="100" height="100"><rect width="100" height="100"/></svg>',
        x: 5,
        y: 7,
      },
    ],
  });
  expect(error).toBeUndefined();
  const read = async () =>
    (await call("read_nodes", { node: "symbol", detail: "summary" })).value[0]
      .children[0];
  const path = await read();
  expect(path.contours).toBeUndefined();
  const result = await call("edit", {
    ops: [
      {
        op: "update",
        id: path.id,
        effects: [
          { kind: "extrude", id: "depth", x: -25, y: 15, color: "#883322" },
        ],
      },
    ],
  });
  expect(result.error).toBeUndefined();
  expect(await read()).toMatchObject({
    bounds: { x: 5, y: 7, w: 100, h: 100 },
    inkBounds: { x: -20, y: 7, w: 125, h: 115 },
    effects: [{ id: "depth", kind: "extrude" }],
  });
  expect(
    (await call("read_nodes", { node: path.id })).value[0].contours.length
  ).toBe(1);
});
