import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor, importSvg } from "@punchpress/engine";

const createShapeNode = (
  id: string,
  x: number,
  fill: string,
  parentId = "root"
) => {
  return {
    appearance: createSolidAppearance({
      fill,
      stroke: "#111111",
      strokeWidth: 6,
    }),
    cornerRadius: 0,
    height: 120,
    id,
    parentId,
    shape: "polygon",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x,
      y: 220,
    },
    type: "shape" as const,
    visible: true,
    width: 120,
  };
};

const createOpenPathNode = (id: string) => {
  return {
    appearance: createSolidAppearance({ stroke: "#111111", strokeWidth: 3 }),
    closed: false,
    fillRule: "nonzero" as const,
    id,
    parentId: "root",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -60, y: 0 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 60, y: 0 },
        pointType: "corner" as const,
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 220,
      y: 220,
    },
    type: "path" as const,
    visible: true,
  };
};

const createVectorNode = (id: string, parentId = "root") => {
  return {
    id,
    name: "Vector",
    parentId,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 0,
      y: 0,
    },
    type: "vector" as const,
    visible: true,
  };
};

const createClosedPathNode = (
  id: string,
  parentId: string,
  x: number,
  fill: string
) => {
  return {
    appearance: createSolidAppearance({
      fill,
      stroke: "#111111",
      strokeWidth: 6,
    }),
    closed: true,
    fillRule: "nonzero" as const,
    id,
    parentId,
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -60, y: -60 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 60, y: -60 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 60, y: 60 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -60, y: 60 },
        pointType: "corner" as const,
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x,
      y: 220,
    },
    type: "path" as const,
    visible: true,
  };
};

const createRectangleVectorNodes = (
  vectorId: string,
  pathId: string,
  x: number,
  fill: string
) => {
  return [
    createVectorNode(vectorId),
    createClosedPathNode(pathId, vectorId, x, fill),
  ];
};

const getFillColor = (node) => {
  return node?.appearance?.fills[0]?.paint.color ?? null;
};

const getSingleResultVector = (editor: Editor) => {
  const vectorNodes = editor.nodes.all.filter((node) => node.type === "vector");

  if (vectorNodes.length !== 1) {
    throw new Error(
      `Expected exactly 1 result vector, received ${vectorNodes.length}.`
    );
  }

  return vectorNodes[0];
};

const getResultPathNodes = (editor: Editor, vectorId: string) => {
  return editor.nodes
    .getChildIds(vectorId)
    .map((nodeId) => editor.nodes.get(nodeId))
    .filter((node) => node?.type === "path");
};

describe("boolean selection", () => {
  test("exposes boolean ops for overlapping same-parent shape selections", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        createShapeNode("shape-back", 180, "#3366FF"),
        createShapeNode("shape-front", 240, "#FF3366"),
      ]);
    editor.selection.set(["shape-back", "shape-front"]);

    expect(editor.document.paths.getBooleanOperations()).toEqual({
      exclude: true,
      hasAny: true,
      intersect: true,
      subtract: true,
      unite: true,
    });
  });

  test("hides boolean ops for open paths", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        createShapeNode("shape-back", 180, "#3366FF"),
        createOpenPathNode("open-path"),
      ]);
    editor.selection.set(["shape-back", "open-path"]);

    expect(editor.document.paths.getBooleanOperations().hasAny).toBe(false);
    expect(editor.document.paths.unite()).toBe(false);
  });

  test("unite replaces the selection with one vector result using the frontmost style", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        createShapeNode("shape-back", 180, "#3366FF"),
        createShapeNode("shape-front", 240, "#FF3366"),
      ]);
    editor.selection.set(["shape-back", "shape-front"]);

    expect(editor.document.paths.unite()).toBe(true);

    const resultVector = getSingleResultVector(editor);
    const resultPaths = getResultPathNodes(editor, resultVector.id);

    expect(resultPaths).toHaveLength(1);
    expect(resultPaths[0]).toMatchObject({
      appearance: createSolidAppearance({
        fill: "#ff3366",
        stroke: "#111111",
        strokeWidth: 6,
      }),
      type: "path",
    });
    expect(editor.selection.ids).toEqual([resultVector.id]);
  });

  test("subtract removes the frontmost shape from the backmost shape", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        createShapeNode("shape-back", 180, "#3366FF"),
        createShapeNode("shape-front", 240, "#FF3366"),
      ]);
    editor.selection.set(["shape-back", "shape-front"]);

    expect(editor.document.paths.subtract()).toBe(true);

    const resultVector = getSingleResultVector(editor);
    const resultPaths = getResultPathNodes(editor, resultVector.id);

    expect(resultPaths).toHaveLength(1);
    expect(getFillColor(resultPaths[0])).toBe("#ff3366");
    expect(editor.selection.ids).toEqual([resultVector.id]);
  });

  test("intersect keeps only the overlapping area", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        createShapeNode("shape-back", 180, "#3366FF"),
        createShapeNode("shape-front", 240, "#FF3366"),
      ]);
    editor.selection.set(["shape-back", "shape-front"]);

    expect(editor.document.paths.intersect()).toBe(true);

    const resultVector = getSingleResultVector(editor);
    const resultPaths = getResultPathNodes(editor, resultVector.id);

    expect(resultPaths).toHaveLength(1);
    expect(getFillColor(resultPaths[0])).toBe("#ff3366");
  });

  test("exclude creates multiple result paths for the xor areas", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        createShapeNode("shape-back", 180, "#3366FF"),
        createShapeNode("shape-front", 240, "#FF3366"),
      ]);
    editor.selection.set(["shape-back", "shape-front"]);

    expect(editor.document.paths.exclude()).toBe(true);

    const resultVector = getSingleResultVector(editor);
    const resultPaths = getResultPathNodes(editor, resultVector.id);

    expect(resultPaths).toHaveLength(2);
    expect(
      resultPaths.every((pathNode) => getFillColor(pathNode) === "#ff3366")
    ).toBe(true);
  });

  test("a Layers range counts a selected vector and its paths once for subtraction", () => {
    const editor = new Editor();
    editor
      .getState()
      .loadNodes([
        ...createRectangleVectorNodes("back", "back-path", 180, "#3366FF"),
        ...createRectangleVectorNodes("front", "front-path", 240, "#FF3366"),
      ]);

    editor.nodes.selectLayerRows(["front-path", "back"]);
    expect(editor.document.paths.getBooleanOperations().hasAny).toBe(false);
    editor.nodes.selectLayerRows(["front", "front-path", "back"]);
    expect(editor.document.paths.subtract()).toBe(true);

    const vector = getSingleResultVector(editor);
    const paths = getResultPathNodes(editor, vector.id);
    expect(paths).toHaveLength(1);
    expect(getFillColor(paths[0])).toBe("#ff3366");
    expect(paths[0]?.transform.x).toBeLessThan(200);
    expect(editor.selection.ids).toEqual([vector.id]);
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.getChildIds("root")).toEqual(["back", "front"]);
    expect(editor.nodes.getChildIds("front")).toEqual(["front-path"]);
    expect(editor.nodes.getChildIds("back")).toEqual(["back-path"]);
  });

  test("unite supports two top-level vectors and keeps a transform frame on the result selection", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        ...createRectangleVectorNodes(
          "vector-back",
          "path-back",
          180,
          "#3366FF"
        ),
        ...createRectangleVectorNodes(
          "vector-front",
          "path-front",
          240,
          "#FF3366"
        ),
      ]);
    editor.selection.set(["vector-back", "vector-front"]);

    expect(editor.document.paths.unite()).toBe(true);

    const resultVector = getSingleResultVector(editor);
    const resultPaths = getResultPathNodes(editor, resultVector.id);
    const transformFrame = editor.nodes.getSelectionTransformFrame([
      resultVector.id,
    ]);

    expect(resultPaths).toHaveLength(1);
    expect(transformFrame).not.toBeNull();
    expect(transformFrame?.bounds.width).toBeGreaterThan(0);
    expect(transformFrame?.bounds.height).toBeGreaterThan(0);
    expect(editor.selection.ids).toEqual([resultVector.id]);
  });

  test("subtract uses document front-to-back order rather than selection order", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        ...createRectangleVectorNodes(
          "vector-back",
          "path-back",
          180,
          "#3366FF"
        ),
        ...createRectangleVectorNodes(
          "vector-front",
          "path-front",
          240,
          "#FF3366"
        ),
      ]);
    editor.selection.set(["vector-front", "vector-back"]);

    expect(editor.document.paths.subtract()).toBe(true);

    const resultVector = getSingleResultVector(editor);
    const resultPaths = getResultPathNodes(editor, resultVector.id);

    expect(resultPaths).toHaveLength(1);
    expect(getFillColor(resultPaths[0])).toBe("#ff3366");
    expect(resultPaths[0]?.transform.x).toBeLessThan(200);
  });

  test("unite rewrites sibling paths inside an existing vector instead of nesting a new vector", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        createVectorNode("vector-node"),
        createClosedPathNode("path-back", "vector-node", 180, "#3366FF"),
        createClosedPathNode("path-front", "vector-node", 240, "#FF3366"),
      ]);

    expect(editor.document.paths.unite(["path-back", "path-front"])).toBe(true);

    const vectorNodes = editor.nodes.all.filter(
      (node) => node.type === "vector"
    );
    const resultPaths = getResultPathNodes(editor, "vector-node");
    const transformFrame = editor.nodes.getSelectionTransformFrame([
      "vector-node",
    ]);

    expect(vectorNodes).toHaveLength(1);
    expect(resultPaths).toHaveLength(1);
    expect(getFillColor(resultPaths[0])).toBe("#ff3366");
    expect(resultPaths[0]).toMatchObject({
      parentId: "vector-node",
      type: "path",
    });
    expect(transformFrame).not.toBeNull();
    expect(transformFrame?.bounds.width).toBeGreaterThan(0);
    expect(transformFrame?.bounds.height).toBeGreaterThan(0);
    expect(editor.selection.ids).toEqual(["vector-node"]);
  });

  test("undo and redo restore boolean geometry changes for top-level vectors", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        ...createRectangleVectorNodes(
          "vector-back",
          "path-back",
          180,
          "#3366FF"
        ),
        ...createRectangleVectorNodes(
          "vector-front",
          "path-front",
          240,
          "#FF3366"
        ),
      ]);
    editor.selection.set(["vector-back", "vector-front"]);

    expect(editor.document.paths.unite()).toBe(true);
    expect(
      editor.nodes.all.filter((node) => node.type === "vector")
    ).toHaveLength(1);
    expect(
      editor.nodes.all.filter((node) => node.type === "path")
    ).toHaveLength(1);

    expect(editor.history.undo()).toBe(true);
    expect(
      editor.nodes.all.filter((node) => node.type === "vector")
    ).toHaveLength(2);
    expect(
      editor.nodes.all.filter((node) => node.type === "path")
    ).toHaveLength(2);
    expect(editor.nodes.get("vector-back")?.type).toBe("vector");
    expect(editor.nodes.get("vector-front")?.type).toBe("vector");
    expect(editor.nodes.get("path-back")?.type).toBe("path");
    expect(editor.nodes.get("path-front")?.type).toBe("path");

    expect(editor.history.redo()).toBe(true);
    expect(
      editor.nodes.all.filter((node) => node.type === "vector")
    ).toHaveLength(1);
    expect(
      editor.nodes.all.filter((node) => node.type === "path")
    ).toHaveLength(1);
  });

  test("top-level boolean results stay serializable across redo", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        ...createRectangleVectorNodes(
          "vector-back",
          "path-back",
          180,
          "#3366FF"
        ),
        ...createRectangleVectorNodes(
          "vector-front",
          "path-front",
          240,
          "#FF3366"
        ),
      ]);
    editor.selection.set(["vector-back", "vector-front"]);

    expect(editor.document.paths.unite()).toBe(true);
    expect(() => editor.document.serialize()).not.toThrow();

    expect(editor.history.undo()).toBe(true);
    expect(editor.history.redo()).toBe(true);
    expect(() => editor.document.serialize()).not.toThrow();
  });

  test("a boolean after an SVG import still builds geometry", async () => {
    const unite = () => {
      const editor = new Editor();
      editor
        .getState()
        .loadNodes([
          createShapeNode("shape-back", 180, "#3366FF"),
          createShapeNode("shape-front", 240, "#FF3366"),
        ]);
      editor.selection.set(["shape-back", "shape-front"]);
      return editor.document.paths.unite();
    };

    expect(unite()).toBe(true);

    await importSvg(
      '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0H9V9Z"/></svg>'
    );

    expect(unite()).toBe(true);
  });
});
