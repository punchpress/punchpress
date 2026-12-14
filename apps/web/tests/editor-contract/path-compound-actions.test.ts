import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";

const createPathNode = (id: string, parentId: string, x: number) => {
  return {
    closed: true,
    appearance: createSolidAppearance({
      fill: "#ff0000",
      stroke: "#000000",
      strokeWidth: 3,
    }),
    fillRule: "nonzero" as const,
    id,
    parentId,
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -40, y: -40 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 40, y: -40 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 40, y: 40 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -40, y: 40 },
        pointType: "corner" as const,
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x,
      y: 200,
    },
    type: "path" as const,
    visible: true,
  };
};

const createPathNodes = () => {
  return [
    createPathNode("path-1", "root", 200),
    createPathNode("path-2", "root", 240),
  ];
};

describe("path compound actions", () => {
  test("wraps selected root paths in a compound container", () => {
    const editor = new Editor();

    editor.getState().loadNodes(createPathNodes() as never);
    editor.selection.set(["path-1", "path-2"]);

    expect(editor.document.paths.canMakeCompound()).toBe(true);
    expect(editor.document.paths.canReleaseCompound()).toBe(false);

    editor.document.paths.makeCompound();

    const vectorNode = editor.selection.node;

    if (vectorNode?.type !== "vector") {
      throw new Error("Expected a compound vector container.");
    }

    const firstPath = editor.nodes.get("path-1");
    const secondPath = editor.nodes.get("path-2");
    const geometry = editor.nodes.getRenderGeometry(vectorNode.id);

    expect(vectorNode?.type).toBe("vector");
    expect(vectorNode?.pathComposition).toBe("unite");
    expect(firstPath?.parentId).toBe(vectorNode.id);
    expect(secondPath?.parentId).toBe(vectorNode.id);
    expect(firstPath?.fillRule).toBe("nonzero");
    expect(secondPath?.fillRule).toBe("nonzero");
    expect(geometry?.paths).toHaveLength(1);
    expect(geometry?.paths[0]?.fillRule).toBe("nonzero");
    expect(geometry?.paths[0]?.d.match(/M/g)?.length).toBe(1);
    expect(editor.document.paths.canMakeCompound()).toBe(false);
    expect(editor.document.paths.canReleaseCompound()).toBe(true);
  });

  test("releases a compound path by unwrapping the container", () => {
    const editor = new Editor();
    editor.getState().loadNodes(createPathNodes() as never);
    editor.selection.set(["path-1", "path-2"]);
    editor.document.paths.makeCompound();

    expect(editor.document.paths.canMakeCompound()).toBe(false);
    expect(editor.document.paths.canReleaseCompound()).toBe(true);

    editor.document.paths.releaseCompound();

    expect(editor.nodes.get("path-1")?.parentId).toBe("root");
    expect(editor.nodes.get("path-2")?.parentId).toBe("root");
    expect(editor.nodes.all.some((node) => node.type === "vector")).toBe(false);
    expect(editor.document.paths.canReleaseCompound()).toBe(false);
    expect(editor.document.paths.canMakeCompound(["path-1", "path-2"])).toBe(
      true
    );
  });

  test("makes a compound path from a selected vector container", () => {
    const editor = new Editor();
    const nodes = [
      {
        id: "vector-1",
        name: "Compound",
        pathComposition: "independent" as const,
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "vector" as const,
        visible: true,
      },
      createPathNode("vector-1-path-1", "vector-1", 200),
      createPathNode("vector-1-path-2", "vector-1", 240),
    ];

    editor.getState().loadNodes(nodes as never);
    editor.selection.select("vector-1");

    expect(editor.document.paths.canMakeCompound()).toBe(true);

    editor.document.paths.makeCompound();

    const firstPath = editor.nodes.get("vector-1-path-1");
    const secondPath = editor.nodes.get("vector-1-path-2");
    const geometry = editor.nodes.getRenderGeometry("vector-1");

    expect(editor.nodes.get("vector-1")?.pathComposition).toBe("unite");
    expect(firstPath?.fillRule).toBe("nonzero");
    expect(secondPath?.fillRule).toBe("nonzero");
    expect(geometry?.paths).toHaveLength(1);
    expect(geometry?.paths[0]?.fillRule).toBe("nonzero");
    expect(geometry?.paths[0]?.d.match(/M/g)?.length).toBe(1);
  });

  test("does not allow partial child-path selection to make a compound on an existing vector", () => {
    const editor = new Editor();
    const nodes = [
      {
        id: "vector-1",
        name: "Vector",
        pathComposition: "independent" as const,
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "vector" as const,
        visible: true,
      },
      createPathNode("vector-1-path-1", "vector-1", 200),
      createPathNode("vector-1-path-2", "vector-1", 240),
    ];

    editor.getState().loadNodes(nodes as never);
    editor.selection.set(["vector-1-path-1"]);

    expect(editor.document.paths.canMakeCompound(["vector-1-path-1"])).toBe(
      false
    );
    expect(editor.document.paths.makeCompound(["vector-1-path-1"])).toBe(false);
    expect(editor.nodes.get("vector-1")?.pathComposition).toBe("independent");
  });

  test("releasing a boolean compound on an existing vector keeps the container", () => {
    const editor = new Editor();
    const nodes = [
      {
        id: "vector-1",
        name: "Vector",
        pathComposition: "independent" as const,
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "vector" as const,
        visible: true,
      },
      createPathNode("vector-1-path-1", "vector-1", 200),
      createPathNode("vector-1-path-2", "vector-1", 240),
    ];

    editor.getState().loadNodes(nodes as never);
    editor.selection.select("vector-1");
    editor.document.paths.makeCompound();

    expect(editor.nodes.get("vector-1")?.pathComposition).toBe("unite");

    editor.document.paths.releaseCompound();

    expect(editor.nodes.get("vector-1")?.type).toBe("vector");
    expect(editor.nodes.get("vector-1")?.pathComposition).toBe("independent");
    expect(editor.nodes.get("vector-1-path-1")?.parentId).toBe("vector-1");
    expect(editor.nodes.get("vector-1-path-2")?.parentId).toBe("vector-1");
  });

  test("does not treat destructive boolean results with compound-fill render as releasable compounds", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        createPathNode("path-1", "root", 200),
        createPathNode("path-2", "root", 420),
      ] as never);
    editor.selection.set(["path-1", "path-2"]);
    editor.document.paths.unite();

    const vectorNode = editor.selection.node;

    if (vectorNode?.type !== "vector") {
      throw new Error("Expected a boolean result vector.");
    }

    expect(vectorNode.pathComposition).toBe("compound-fill");
    expect(editor.document.paths.canReleaseCompound()).toBe(false);
    expect(editor.document.paths.releaseCompound()).toBe(false);
  });
});
