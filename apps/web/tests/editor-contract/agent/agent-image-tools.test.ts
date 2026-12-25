import { expect, test } from "bun:test";
import {
  type AgentHost,
  type AgentImageTools,
  createLocalAgentSession,
  handleToolCall,
  listAgentTools,
} from "@punchpress/agent";
import {
  createDefaultImageNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

const src =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
const agent = { id: "a1", name: "Claude" };
const square = {
  color: "#006040",
  loops: [
    [
      [10, 10],
      [60, 10],
      [70, 70],
      [10, 60],
      [10, 10],
    ],
  ] as [number, number][][],
};

const setup = (tools: AgentImageTools) => {
  const editor = new Editor();
  const image = {
    ...createDefaultImageNode({ height: 160, name: "Patch", src, width: 200 }),
    transform: { rotation: 30, scaleX: 2, scaleY: 1, x: 120, y: 70 },
  };
  const upper = createDefaultShapeNode();
  editor.getState().loadNodes([image, upper]);
  editor.selection.select(upper.id);
  editor.history.reset();
  let open = true;
  const host = {
    getSession: () => createLocalAgentSession(editor, agent),
    imageTools: tools,
    isOpen: () => open,
  } as unknown as AgentHost;
  return {
    call: async (name: string, args: object, signal?: AbortSignal) => {
      const result = await handleToolCall(host, agent, { args, name, signal });
      const [part] = result.content;
      const text = part.type === "text" ? part.text : "";
      return result.isError ? { error: text } : JSON.parse(text);
    },
    close: () => {
      open = false;
    },
    editor,
    image,
    upper,
  };
};

const removeBackground = async () => ({ height: 320, src, width: 400 });

test("an agent cuts out an image in place without touching the person's selection or undo", async () => {
  const { call, editor, image, upper } = setup({ removeBackground });
  const { id, original } = await call("remove_background", { node: image.id });
  expect(original).toBe(image.id);
  expect(editor.nodes.getChildIds("root")).toEqual([image.id, id, upper.id]);
  expect(editor.nodes.get(image.id)?.visible).toBe(false);
  expect(editor.nodes.get(id)).toMatchObject({
    height: 160,
    name: "Patch · Cutout",
    pixelWidth: 400,
    src,
    transform: image.transform,
    width: 200,
  });
  expect(editor.selection.ids).toEqual([upper.id]);
  expect(editor.history.undo()).toBe(false);
  expect(editor.document.images.getCutoutOriginal(id)?.id).toBe(image.id);
});

test("an agent trace matches what the person's Vectorize would place", async () => {
  const art = { height: 80, layers: [square, square], width: 100 };
  const byAgent = setup({ vectorize: async () => art });
  const { id, inks } = await byAgent.call("vectorize_image", {
    finish: "solid",
    node: byAgent.image.id,
  });
  expect(inks).toEqual(["#006040"]);
  const byPerson = setup({});
  byPerson.editor.document.images.applyVectorization(byPerson.image.id, art);
  const shapes = ({ editor }: typeof byAgent, group: string) =>
    editor.nodes.getChildIds(group).map((childId) => {
      const {
        id: _id,
        parentId: _parent,
        ...node
      } = editor.nodes.get(childId) as { id: string; parentId: string };
      return node;
    });
  const expected = shapes(byPerson, byPerson.editor.selection.ids[0]);
  expect(expected.length).toBeGreaterThan(0);
  expect(shapes(byAgent, id)).toEqual(expected);
});

test("nothing is sent for an image that cannot be replaced", async () => {
  let calls = 0;
  const { call, editor, image, upper } = setup({
    removeBackground: () => {
      calls += 1;
      return removeBackground();
    },
  });
  expect(await call("remove_background", { node: upper.id })).toEqual({
    error: `${upper.id} is not an image node.`,
  });
  editor.nodes.updateMany([image.id], (node) => ({ ...node, locked: true }));
  expect((await call("remove_background", { node: image.id })).error).toContain(
    "locked"
  );
  expect(calls).toBe(0);
});

test("a result that arrives after a delete, a cancel, or a closed document is dropped", async () => {
  for (const interrupt of ["delete", "cancel", "close"] as const) {
    const controller = new AbortController();
    const scene: ReturnType<typeof setup> = setup({
      removeBackground: () => {
        if (interrupt === "delete")
          scene.editor.getState().deleteNodeById(scene.image.id);
        if (interrupt === "cancel") controller.abort();
        if (interrupt === "close") scene.close();
        return removeBackground();
      },
    });
    const before = interrupt === "delete" ? 1 : 2;
    const result = await scene.call(
      "remove_background",
      { node: scene.image.id },
      controller.signal
    );
    expect(result.error).toBeString();
    expect(scene.editor.nodes.all).toHaveLength(before);
  }
});

test("hosts list only the image tools they can run", () => {
  const names = (tools?: AgentImageTools) =>
    listAgentTools({ imageTools: tools }).map(({ name }) => name);
  expect(names()).not.toContain("remove_background");
  expect(names()).not.toContain("vectorize_image");
  expect(names({ removeBackground })).toContain("remove_background");
  expect(names({ removeBackground })).not.toContain("vectorize_image");
});
