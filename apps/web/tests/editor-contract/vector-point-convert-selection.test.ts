import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";

const createPathNode = () => {
  return {
    closed: true,
    appearance: createSolidAppearance({
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidth: 12,
    }),
    fillRule: "nonzero" as const,
    id: "vector-node",
    parentId: "root",
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -120, y: -90 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 120, y: -90 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 120, y: 90 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: -120, y: 90 },
        pointType: "corner" as const,
      },
    ],
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 320,
      y: 220,
    },
    type: "path" as const,
    visible: true,
  };
};

describe("vector point convert selection", () => {
  test("setPathPointType converts every selected vector anchor", () => {
    const editor = new Editor();
    const node = createPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoints([
      {
        contourIndex: 0,
        segmentIndex: 0,
      },
      {
        contourIndex: 0,
        segmentIndex: 1,
      },
    ]);

    expect(editor.document.paths.points.setType("smooth", node.id)).toBe(true);

    const nextNode = editor.nodes.get(node.id);

    if (nextNode?.type !== "path") {
      throw new Error("Expected the path node to remain after conversion.");
    }

    expect(nextNode.segments[0]?.pointType).toBe("smooth");
    expect(nextNode.segments[1]?.pointType).toBe("smooth");
    expect(nextNode.segments[2]?.pointType).toBe("corner");
    expect(editor.tools.pathEditing.points).toEqual([
      {
        contourIndex: 0,
        segmentIndex: 0,
      },
      {
        contourIndex: 0,
        segmentIndex: 1,
      },
    ]);
  });

  test("setPathPointType collapses every selected smooth anchor back to corner", () => {
    const editor = new Editor();
    const node = createPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoints([
      {
        contourIndex: 0,
        segmentIndex: 0,
      },
      {
        contourIndex: 0,
        segmentIndex: 1,
      },
    ]);
    editor.document.paths.points.setType("smooth", node.id);

    expect(editor.document.paths.points.setType("corner", node.id)).toBe(true);

    const nextNode = editor.nodes.get(node.id);

    if (nextNode?.type !== "path") {
      throw new Error("Expected the path node to remain after conversion.");
    }

    expect(nextNode.segments[0]).toMatchObject({
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      pointType: "corner",
    });
    expect(nextNode.segments[1]).toMatchObject({
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      pointType: "corner",
    });
  });
});
