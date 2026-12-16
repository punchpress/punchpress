import { describe, expect, test } from "bun:test";
import {
  createDefaultPathNode,
  createDefaultShapeNode,
  Editor,
  withPathNodeContours,
} from "@punchpress/engine";

const fill = (color: string) => ({
  enabled: true,
  id: "fill-1",
  opacity: 1,
  paint: { color, kind: "solid" as const },
});

const stroke = (color: string, width: number) => ({
  align: "center" as const,
  cap: "round" as const,
  enabled: true,
  id: "stroke-1",
  join: "round" as const,
  miterLimit: 4,
  opacity: 1,
  paint: { color, kind: "solid" as const },
  width,
});

const square = (x: number) => ({
  closed: true,
  segments: [
    [x, 0],
    [x + 100, 0],
    [x + 100, 100],
    [x, 100],
  ].map(([px, py]) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point: { x: px, y: py },
    pointType: "corner" as const,
  })),
});

describe("appearance edits and geometry", () => {
  test("color and opacity edits reuse shape geometry; width edits rebuild it", () => {
    const editor = new Editor();
    const shape = {
      ...createDefaultShapeNode("polygon"),
      id: "shape",
      appearance: { fills: [fill("#ff0000")], strokes: [stroke("#000000", 4)] },
    };

    editor.getState().loadNodes([shape] as never);

    const geometry = editor.nodes.getGeometry("shape");

    editor.nodes.update("shape", {
      appearance: {
        fills: [{ ...fill("#00ff00"), opacity: 0.5 }],
        strokes: [stroke("#123456", 4)],
      },
    });
    expect(editor.nodes.getGeometry("shape")).toBe(geometry);

    editor.nodes.update("shape", {
      appearance: {
        fills: [fill("#00ff00")],
        strokes: [stroke("#123456", 20)],
      },
    });

    const widened = editor.nodes.getGeometry("shape");

    expect(widened).not.toBe(geometry);
    expect(widened?.paths).toBe(geometry?.paths);
    expect(widened?.bbox.width).toBeCloseTo((geometry?.bbox.width ?? 0) + 16);
  });

  test("stroke width edits on path nodes inflate bounds while reusing base paths", () => {
    const editor = new Editor();
    const pathNode = {
      ...withPathNodeContours({ ...createDefaultPathNode("root"), id: "p" }, [
        square(0),
      ]),
      appearance: { fills: [fill("#ff0000")], strokes: [stroke("#000000", 4)] },
    };

    editor.getState().loadNodes([pathNode] as never);

    const before = editor.nodes.getGeometry("p");

    editor.nodes.update("p", {
      appearance: {
        fills: [fill("#ff0000")],
        strokes: [stroke("#000000", 24)],
      },
    });

    const after = editor.nodes.getGeometry("p");

    expect(after).not.toBe(before);
    expect(after?.paths).toBe(before?.paths);
    expect(after?.bbox.width).toBeCloseTo((before?.bbox.width ?? 0) + 20);
  });

  test("drop-shadow scrubs reuse cached appearance objects", () => {
    const editor = new Editor();
    const shape = {
      ...createDefaultShapeNode("polygon"),
      appearance: { fills: [fill("#ff0000")], strokes: [] },
      effects: [
        {
          blur: 4,
          color: "#000000",
          enabled: true,
          id: "shadow-1",
          kind: "drop-shadow" as const,
          opacity: 0.5,
          x: 4,
          y: 4,
        },
      ],
      id: "shadow-shape",
    };

    editor.getState().loadNodes([shape] as never);

    const beforeNode = editor.nodes.get("shadow-shape");
    const beforeGeometry = editor.nodes.getGeometry("shadow-shape");
    const beforeObjects = editor.appearance.buildObjects(
      beforeNode,
      beforeGeometry
    );

    editor.nodes.update("shadow-shape", {
      effects: [
        {
          blur: 24,
          color: "#000000",
          enabled: true,
          id: "shadow-1",
          kind: "drop-shadow" as const,
          opacity: 0.5,
          x: 4,
          y: 4,
        },
      ],
    });

    const afterNode = editor.nodes.get("shadow-shape");
    const afterGeometry = editor.nodes.getGeometry("shadow-shape");
    const afterObjects = editor.appearance.buildObjects(
      afterNode,
      afterGeometry
    );

    expect(afterGeometry).toBe(beforeGeometry);
    expect(afterObjects).toBe(beforeObjects);
  });

  test("recoloring a vector child keeps the compiled vector surface", () => {
    const editor = new Editor();
    const vector = {
      id: "vector",
      name: "Vector",
      opacity: 1,
      parentId: "root",
      pathComposition: "unite",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      type: "vector",
      visible: true,
    };
    const child = (id: string, x: number, color: string) => ({
      ...withPathNodeContours({ ...createDefaultPathNode("vector"), id }, [
        square(x),
      ]),
      appearance: { fills: [fill(color)], strokes: [] },
    });

    editor
      .getState()
      .loadNodes([
        vector,
        child("a", 0, "#ff0000"),
        child("b", 50, "#0000ff"),
      ] as never);

    const surface = editor.nodes.getRenderGeometry("vector");

    editor.nodes.update("b", {
      appearance: { fills: [fill("#00ff00")], strokes: [] },
    });

    expect(editor.nodes.getRenderGeometry("vector")).toBe(surface);
  });
});

describe("hit testing without paint", () => {
  test("a node with every layer disabled stays clickable by its area", () => {
    const editor = new Editor();
    const shape = {
      ...createDefaultShapeNode("polygon"),
      id: "shape",
      appearance: {
        fills: [{ ...fill("#ff0000"), enabled: false }],
        strokes: [],
      },
    };

    editor.getState().loadNodes([shape] as never);

    const bounds = editor.nodes.getRenderFrame("shape")?.bounds;
    const center = {
      x: ((bounds?.minX ?? 0) + (bounds?.maxX ?? 0)) / 2,
      y: ((bounds?.minY ?? 0) + (bounds?.maxY ?? 0)) / 2,
    };

    expect(editor.nodes.hitTestPoint("shape", center)).toBe(true);
  });
});
