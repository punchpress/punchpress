import { describe, expect, test } from "bun:test";
import {
  type AgentHost,
  createLocalAgentSession,
  handleToolCall,
} from "@punchpress/agent";
import { Editor } from "@punchpress/engine";

const setup = () => {
  const editor = new Editor();
  const host: AgentHost = {
    getSession: (identity) => createLocalAgentSession(editor, identity),
    exportFrame: async () => ({ location: "memory" }),
    renderFrame: async () => {
      throw new Error("Unexpected frame render");
    },
  };
  const call = (name: string, args: unknown) =>
    handleToolCall(host, { id: "tester", name: "Tester" }, { name, args });
  const read = async (name: string, args: unknown) => {
    const result = await call(name, args);
    const text = result.content.find((part) => part.type === "text")?.text;
    if (result.isError) throw new Error(text);
    return JSON.parse(text ?? "null");
  };
  return { call, read, editor, host };
};

describe("duplicate_frame", () => {
  test("copies a nested design with fresh ids, shared image bytes and editable local positions", async () => {
    const { editor, read } = setup();
    await read("edit", {
      ops: [
        {
          op: "create",
          node: {
            type: "frame",
            id: "f",
            name: "Front",
            x: 70,
            y: -50,
            width: 800,
            background: "#151515",
          },
        },
        {
          op: "create",
          node: {
            type: "text",
            id: "title",
            parentId: "f",
            text: "DAISY",
            x: 100,
            y: 190,
            rotation: 10,
            outline: { width: 4, color: "#ffffff" },
          },
        },
        {
          op: "place_image",
          id: "art",
          parentId: "f",
          source: {
            dataUrl:
              "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGP4z8DwHwyhDAA/2wX7+K0jZQAAAABJRU5ErkJggg==",
          },
        },
        {
          op: "create",
          node: { type: "group", id: "g", childIds: ["title", "art"] },
        },
      ],
    });
    const before = await read("read_nodes", { frame: "f" });
    const { frameId, idMap } = await read("duplicate_frame", {
      name: "Alternate",
    });
    expect(frameId).toBe(idMap.f);
    expect(new Set(Object.values(idMap)).size).toBe(4);
    const [copy] = await read("read_nodes", { frame: frameId });
    expect(copy).toMatchObject({
      x: 1070,
      y: -50,
      width: 800,
      background: "#151515",
      name: "Alternate",
    });
    const group = copy.children[0];
    expect(group.id).toBe(idMap.g);
    expect(group.children[0]).toMatchObject({
      parentId: idMap.g,
      id: idMap.title,
      x: 100,
      y: 190,
      rotation: 10,
      appearance: before[0].children[0].children[0].appearance,
    });
    expect(group.children[1]).toMatchObject({
      id: idMap.art,
      assetId: before[0].children[0].children[1].assetId,
    });
    await read("edit", {
      ops: [{ op: "update", id: idMap.title, text: "DUSTY" }],
    });
    expect(await read("read_nodes", { frame: "f" })).toEqual(before);
    expect(editor.selection.ids).toEqual([]);
    editor.history.undo();
    expect(editor.nodes.get(frameId)).toBeTruthy();
  });

  test("keeps a detached mask aligned with its copied layer", async () => {
    const { read, editor } = setup();
    const mask = {
      assetId: null,
      linked: false,
      placement: [1, 0, 0, 1, 8, 15],
      enabled: true,
      density: 1,
      feather: 0,
      outside: 255,
      bounds: { x: 0, y: 0, width: 0, height: 0 },
    };
    await read("edit", {
      ops: [
        { op: "create", node: { type: "frame", id: "f", x: 0, y: 0 } },
        {
          op: "create",
          node: {
            type: "shape",
            shape: "ellipse",
            width: 25,
            height: 25,
            id: "dot",
            parentId: "f",
          },
        },
        { op: "update", id: "dot", mask },
      ],
    });
    const { idMap } = await read("duplicate_frame", {
      frame: "f",
      x: 100,
      y: -50,
    });
    expect(editor.nodes.get(idMap.dot).mask.placement).toEqual([
      1, 0, 0, 1, 108, -35,
    ]);
    expect(editor.nodes.get("dot").mask.placement).toEqual(mask.placement);
  });

  test("duplicates within an atomic batch and rolls back invalid copies", async () => {
    const { read, call, editor } = setup();
    const result = await read("edit", {
      ops: [
        { op: "create", node: { type: "frame", id: "a" } },
        { op: "duplicate_frame", frame: "a", id: "b", x: -100, y: 200 },
        { op: "update", id: "b", name: "Alternate" },
      ],
    });
    expect(result.duplicates[0].idMap).toEqual({ a: "b" });
    expect(editor.nodes.get("b")).toMatchObject({
      name: "Alternate",
      transform: { x: -100, y: 200 },
    });
    const failed = await call("edit", {
      ops: [
        { op: "duplicate_frame", frame: "a", id: "c" },
        { op: "duplicate_frame", frame: "b", id: "a" },
      ],
    });
    expect(failed.isError).toBe(true);
    expect(editor.nodes.get("c")).toBeFalsy();
  });
});

test("preview_fonts measures actual type in order and flags unknown faces without touching the document", async () => {
  const { call, editor, host } = setup();
  const font = editor.nodes.fonts.getDefault();
  editor.nodes.fonts.setBytesLoader(() =>
    Bun.file(
      new URL(
        import.meta
          .resolve("@fontsource/source-sans-pro/files/source-sans-pro-all-400-normal.woff")
      )
    ).arrayBuffer()
  );
  const before = editor.store.getRecords();
  const labels: string[] = [];
  const counts: number[] = [];
  host.renderFontPreview = async ({ samples }) => {
    for (const sample of samples) {
      labels.push(sample.label);
      counts.push(sample.geometry?.paths.filter((path) => path.d).length ?? 0);
    }
    return new Uint8Array([1, 2, 3]);
  };
  const result = await call("preview_fonts", {
    text: "DAISY & DUSTY",
    fonts: [
      { postscriptName: font.postscriptName },
      { family: "Unknown Face" },
    ],
  });
  expect(result.isError).toBeUndefined();
  expect(result.content[0]).toEqual({
    type: "image",
    mimeType: "image/png",
    data: "AQID",
  });
  expect(counts).toEqual([11, 0]);
  expect(labels).toEqual([
    expect.stringContaining(font.family),
    expect.stringContaining("Unknown Face"),
  ]);
  expect(result.content[1]).toMatchObject({
    text: expect.stringContaining("No font"),
  });
  expect(editor.store.getRecords()).toEqual(before);
});
