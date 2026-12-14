import { describe, expect, test } from "bun:test";
import {
  createSolidAppearance,
  Editor,
  estimateBounds,
} from "@punchpress/engine";

const FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
} as const;

const createEditor = () => {
  const editor = new Editor();

  editor.nodes.fonts.applyLocalCatalog({
    error: "",
    fonts: [{ ...FONT, id: "arialmt" }],
    state: "ready",
  });

  return editor;
};

const createPathNode = (id, x = 200, y = 160) => {
  return {
    closed: true,
    appearance: createSolidAppearance({
      fill: "#ff0000",
      stroke: "#111111",
      strokeWidth: 3,
    }),
    fillRule: "nonzero",
    id,
    parentId: "root",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -60, y: -40 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 60, y: -40 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 60, y: 40 },
        pointType: "corner",
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -60, y: 40 },
        pointType: "corner",
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x,
      y,
    },
    type: "path",
    visible: true,
  } as const;
};

const createVectorContainerNode = (
  id: string,
  pathComposition:
    | "compound-fill"
    | "exclude"
    | "independent"
    | "intersect"
    | "subtract"
    | "unite" = "independent"
) => {
  return {
    id,
    name: id,
    parentId: "root",
    pathComposition,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 0,
      y: 0,
    },
    type: "vector",
    visible: true,
  } as const;
};

const createArtboardNode = (id: string, x = 0, y = 0) => {
  return {
    background: "#ffffff",
    height: 320,
    id,
    locked: false,
    name: id,
    parentId: "root",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x,
      y,
    },
    type: "artboard",
    visible: true,
    width: 320,
  } as const;
};

const createCircleTextNode = () => {
  return {
    appearance: createSolidAppearance({ fill: "#000000" }),
    font: FONT,
    fontSize: 120,
    id: "circle-node",
    parentId: "root",
    text: "CIRCLE",
    tracking: 0,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 380,
      y: 220,
    },
    type: "text",
    visible: true,
    warp: {
      kind: "circle",
      pathPosition: 0,
      radius: 320,
      sweepDeg: 140,
    },
  } as const;
};

const createPlainTextNode = () => {
  return {
    appearance: createSolidAppearance({ fill: "#000000" }),
    font: FONT,
    fontSize: 120,
    id: "text-node",
    parentId: "root",
    text: "TEXT",
    tracking: 0,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 380,
      y: 220,
    },
    type: "text",
    visible: true,
    warp: {
      kind: "none",
    },
  } as const;
};

const mockCircleGuideGeometry = (editor, node) => {
  const bbox = estimateBounds(node);
  const originalGetById = editor.geometry.getById.bind(editor.geometry);

  editor.geometry.getById = (nodes, fontRevision, nodeId) => {
    if (nodeId !== node.id) {
      return originalGetById(nodes, fontRevision, nodeId);
    }

    return {
      bbox,
      guide: { kind: "circle" },
      paths: [],
      ready: true,
      selectionBounds: null,
    };
  };
};

describe("canvas overlay state queries", () => {
  test("returns single-node transform overlay state for a selected path", () => {
    const editor = createEditor();

    editor.getState().loadNodes([createPathNode("path-1")]);
    editor.selection.select("path-1");

    expect(editor.nodes.getCanvasTransformOverlayState()).toMatchObject({
      isDraggable: true,
      isResizable: true,
      isRotatable: true,
      mode: "single",
      selectedNodeId: "path-1",
    });
  });

  test("suppresses the transform overlay when path editing replaces transform chrome", () => {
    const editor = createEditor();

    editor.getState().loadNodes([createPathNode("path-1")]);
    editor.selection.select("path-1");
    editor.tools.pathEditing.start("path-1");

    expect(editor.nodes.getCanvasTransformOverlayState()).toBeNull();
  });

  test("keeps text path nodes draggable while path editing", () => {
    const editor = createEditor();
    const node = createCircleTextNode();

    editor.getState().loadNodes([node]);
    mockCircleGuideGeometry(editor, node);
    editor.selection.select(node.id);
    expect(editor.tools.pathEditing.start(node.id)).toBe(true);
    editor.tools.setActive("node");

    expect(editor.nodes.getCanvasTransformOverlayState()).toMatchObject({
      isDraggable: true,
      isRotatable: false,
      mode: "single",
      selectedNodeId: "circle-node",
    });
  });

  test("returns multi-node transform overlay state for a multi-selection", () => {
    const editor = createEditor();

    editor
      .getState()
      .loadNodes([
        createPathNode("path-1", 200, 160),
        createPathNode("path-2", 420, 200),
      ]);
    editor.selection.set(["path-1", "path-2"]);

    expect(editor.nodes.getCanvasTransformOverlayState()).toMatchObject({
      isDraggable: true,
      isResizable: true,
      isRotatable: true,
      mode: "multi",
      nodeIds: ["path-1", "path-2"],
    });
  });

  test("disables rotation when a multi-selection includes an artboard", () => {
    const editor = createEditor();

    editor
      .getState()
      .loadNodes([
        createArtboardNode("artboard-1", 0, 0),
        createPathNode("path-1", 420, 200),
      ]);
    editor.selection.set(["artboard-1", "path-1"]);

    expect(editor.nodes.getCanvasTransformOverlayState()).toMatchObject({
      isDraggable: true,
      isResizable: true,
      isRotatable: false,
      mode: "multi",
      nodeIds: ["artboard-1", "path-1"],
    });
  });

  test("returns a selection ghost for a selected child path inside a subtract compound", () => {
    const editor = createEditor();

    editor.getState().loadNodes([
      createVectorContainerNode("vector-container", "subtract"),
      {
        ...createPathNode("path-back", 260, 260),
        parentId: "vector-container",
      },
      {
        ...createPathNode("path-front", 320, 260),
        parentId: "vector-container",
      },
    ]);
    editor.getState().selectNodes(["path-front"]);

    expect(editor.nodes.getCanvasTransformOverlayState()).toMatchObject({
      mode: "single",
      selectedNodeId: "path-front",
      selectionGhost: {
        bbox: expect.any(Object),
        nodeId: "path-front",
        paths: expect.any(Array),
      },
    });
    expect(
      editor.nodes.getCanvasTransformOverlayState()?.selectionGhost?.paths
        .length
    ).toBeGreaterThan(0);
  });

  test("applies a transformed compound parent frame to a selected child path", () => {
    const editor = createEditor();

    editor.getState().loadNodes([
      {
        ...createVectorContainerNode("vector-container", "subtract"),
        transform: {
          rotation: 30,
          scaleX: 1.4,
          scaleY: 0.8,
          x: 40,
          y: 80,
        },
      },
      {
        ...createPathNode("path-back", 260, 260),
        parentId: "vector-container",
      },
      {
        ...createPathNode("path-front", 320, 260),
        parentId: "vector-container",
      },
    ]);
    editor.getState().selectNodes(["path-front"]);

    const frame = editor.nodes.getTransformFrame("path-front");
    const overlayState = editor.nodes.getCanvasTransformOverlayState();

    expect(frame?.transform).toBe("rotate(30deg)");
    expect(frame?.bounds.width).toBeCloseTo(172.2, 1);
    expect(frame?.bounds.height).toBeCloseTo(66.4, 1);
    expect(overlayState?.selectionGhost?.bbox).toMatchObject({
      minX: 0,
      minY: 0,
    });
    expect(overlayState?.selectionGhost?.bbox.width).toBeCloseTo(
      frame?.bounds.width ?? 0,
      1
    );
    expect(overlayState?.selectionGhost?.bbox.height).toBeCloseTo(
      frame?.bounds.height ?? 0,
      1
    );
    expect(overlayState?.selectionGhost?.paths[0]?.transform).toContain(
      "matrix("
    );
  });

  test("returns text path overlay state for a selected guided text node", () => {
    const editor = createEditor();
    const node = createCircleTextNode();

    editor.getState().loadNodes([node]);
    mockCircleGuideGeometry(editor, node);
    editor.selection.select(node.id);

    const overlayState = editor.nodes.getTextPathOverlayState();

    expect(overlayState?.node.id).toBe("circle-node");
    expect(overlayState?.isPathEditing).toBe(false);
    expect(overlayState?.isSelectionRotating).toBe(false);
    expect(overlayState?.geometry.guide).toEqual({ kind: "circle" });
  });

  test("does not return text path overlay state for plain text without a guide", () => {
    const editor = createEditor();

    editor.getState().loadNodes([createPlainTextNode()]);
    editor.selection.select("text-node");

    expect(editor.nodes.getTextPathOverlayState()).toBeNull();
  });

  test("returns vector path overlay state for an active path-edit session", () => {
    const editor = createEditor();

    editor.getState().loadNodes([createPathNode("path-1")]);
    editor.selection.select("path-1");
    editor.tools.pathEditing.start("path-1");

    const overlayState = editor.nodes.getVectorPathOverlayState();

    expect(overlayState?.isPathEditing).toBe(true);
    expect(overlayState?.node.id).toBe("path-1");
    expect(overlayState?.editablePathSession.backend).toBe("vector-path");
    expect(overlayState?.geometry.bbox).toBeTruthy();
  });
});
