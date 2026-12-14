import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import { confirmMergeCurves } from "../../src/components/editor/merge-curves-command";

const segment = (x: number, y: number) => ({
  handleIn: { x: 0, y: 0 },
  handleOut: { x: 0, y: 0 },
  point: { x, y },
  pointType: "corner" as const,
});

const createPathNode = ({
  contours,
  id,
  opacity = 1,
  stroke = "#000000",
  x = 0,
}: {
  contours: Array<{
    closed: boolean;
    segments: ReturnType<typeof segment>[];
  }>;
  id: string;
  opacity?: number;
  stroke?: string;
  x?: number;
}) => ({
  appearance: createSolidAppearance({
    cap: "butt",
    join: "miter",
    stroke,
    strokeWidth: 2,
  }),
  contours,
  fillRule: "nonzero" as const,
  id,
  opacity,
  parentId: "root",
  transform: {
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    x,
    y: 0,
  },
  type: "path" as const,
  visible: true,
});

const getStrokeColor = (node) => {
  return node.appearance?.strokes[0]?.paint.color ?? null;
};

describe("path curve actions", () => {
  test("opacity differences require the mixed-style confirmation", () => {
    const editor = new Editor();
    editor.getState().loadNodes([
      createPathNode({
        contours: [
          { closed: false, segments: [segment(0, 0), segment(20, 0)] },
        ],
        id: "opaque",
      }),
      createPathNode({
        contours: [
          { closed: false, segments: [segment(40, 0), segment(60, 0)] },
        ],
        id: "faded",
        opacity: 0.3,
      }),
    ]);
    editor.selection.set(["opaque", "faded"]);

    expect(editor.document.paths.hasMixedCurveStyles()).toBe(true);
  });

  test("a pending merge cannot run in another editor with matching node IDs", () => {
    const first = new Editor();
    const second = new Editor();
    const nodes = [
      createPathNode({
        contours: [
          { closed: false, segments: [segment(0, 0), segment(20, 0)] },
        ],
        id: "red",
        stroke: "#ff0000",
      }),
      createPathNode({
        contours: [
          { closed: false, segments: [segment(40, 0), segment(60, 0)] },
        ],
        id: "blue",
        stroke: "#0000ff",
      }),
    ];
    first.getState().loadNodes(nodes);
    second.getState().loadNodes(nodes);
    const pending = { editor: first, nodeIds: ["red", "blue"] };

    expect(confirmMergeCurves(second, pending)).toBe(false);
    expect(second.nodes.all).toHaveLength(2);
    expect(first.nodes.all).toHaveLength(2);
    expect(confirmMergeCurves(first, pending)).toBe(true);
    expect(first.nodes.all).toHaveLength(1);
    expect(second.nodes.all).toHaveLength(2);
  });

  test("mixed styles are disclosed before merging, and merge remains one style through Separate", () => {
    const editor = new Editor();
    editor.getState().loadNodes([
      createPathNode({
        contours: [
          { closed: false, segments: [segment(0, 0), segment(20, 0)] },
        ],
        id: "red",
        stroke: "#ff0000",
      }),
      createPathNode({
        contours: [
          { closed: false, segments: [segment(0, 0), segment(20, 0)] },
        ],
        id: "blue",
        stroke: "#0000ff",
        x: 40,
      }),
    ]);
    editor.selection.set(["red", "blue"]);

    expect(editor.document.paths.hasMixedCurveStyles()).toBe(true);
    expect(editor.nodes.all.map(getStrokeColor)).toEqual([
      "#ff0000",
      "#0000ff",
    ]);

    expect(editor.document.paths.mergeCurves()).toBe(true);
    expect(editor.nodes.all.map(getStrokeColor)).toEqual(["#ff0000"]);

    expect(editor.document.paths.separateCurves()).toBe(true);
    expect(editor.nodes.all.map(getStrokeColor)).toEqual([
      "#ff0000",
      "#ff0000",
    ]);

    editor.history.undo();
    editor.history.undo();
    expect(editor.nodes.all.map(getStrokeColor)).toEqual([
      "#ff0000",
      "#0000ff",
    ]);
  });

  test("merge curves combines selected path nodes as one multi-contour path", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      createPathNode({
        contours: [
          { closed: false, segments: [segment(0, 0), segment(20, 0)] },
        ],
        id: "left",
      }),
      createPathNode({
        contours: [
          { closed: false, segments: [segment(0, 0), segment(20, 0)] },
        ],
        id: "right",
        x: 40,
      }),
    ]);
    editor.selection.set(["left", "right"]);

    expect(editor.document.paths.hasMixedCurveStyles()).toBe(false);
    expect(editor.document.paths.mergeCurves()).toBe(true);

    const mergedPath = editor.nodes.get("left");

    expect(editor.nodes.all.map((node) => node.id)).toEqual(["left"]);
    expect(editor.selection.ids).toEqual(["left"]);
    expect(mergedPath?.type).toBe("path");
    expect(mergedPath?.contours).toHaveLength(2);
    expect(mergedPath?.contours[1]?.segments[0]?.point.x).toBe(40);
  });

  test("separate curves splits a multi-contour path into path nodes", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      createPathNode({
        contours: [
          { closed: false, segments: [segment(0, 0), segment(20, 0)] },
          { closed: false, segments: [segment(40, 0), segment(60, 0)] },
        ],
        id: "path",
      }),
    ]);
    editor.selection.set(["path"]);

    expect(editor.document.paths.separateCurves()).toBe(true);

    expect(editor.nodes.all).toHaveLength(2);
    expect(editor.nodes.all.map((node) => node.type)).toEqual(["path", "path"]);
    expect(editor.nodes.all.map((node) => node.contours.length)).toEqual([
      1, 1,
    ]);
    expect(editor.selection.ids).toHaveLength(2);
  });

  test("join curves connects the nearest endpoints of two selected open paths", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      createPathNode({
        contours: [
          { closed: false, segments: [segment(0, 0), segment(20, 0)] },
        ],
        id: "left",
      }),
      createPathNode({
        contours: [
          { closed: false, segments: [segment(40, 0), segment(60, 0)] },
        ],
        id: "right",
      }),
    ]);
    editor.selection.set(["left", "right"]);

    expect(editor.document.paths.joinCurves()).toBe(true);

    const joinedPath = editor.nodes.get("left");

    expect(editor.nodes.all.map((node) => node.id)).toEqual(["left"]);
    expect(joinedPath?.contours).toHaveLength(1);
    expect(joinedPath?.contours[0]?.closed).toBe(false);
    expect(
      joinedPath?.contours[0]?.segments.map((entry) => entry.point.x)
    ).toEqual([0, 20, 40, 60]);
  });

  test("close curve closes the active open contour", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      createPathNode({
        contours: [
          { closed: false, segments: [segment(0, 0), segment(20, 0)] },
        ],
        id: "path",
      }),
    ]);
    editor.selection.select("path");
    editor.tools.pathEditing.start("path");
    editor.tools.pathEditing.setPoint({ contourIndex: 0, segmentIndex: 1 });

    expect(editor.document.paths.closeContour()).toBe(true);
    expect(editor.nodes.get("path")?.contours[0]?.closed).toBe(true);
    expect(editor.tools.pathEditing.point).toEqual({
      contourIndex: 0,
      segmentIndex: 0,
    });
  });
});
