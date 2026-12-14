import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";

const createRectPath = (id, parentId, halfWidth, halfHeight) => {
  return {
    appearance: createSolidAppearance({ fill: "#3366ff" }),
    closed: true,
    fillRule: "nonzero",
    id,
    parentId,
    segments: [
      { x: -halfWidth, y: -halfHeight },
      { x: halfWidth, y: -halfHeight },
      { x: halfWidth, y: halfHeight },
      { x: -halfWidth, y: halfHeight },
    ].map((point) => ({
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point,
      pointType: "corner",
    })),
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 260, y: 260 },
    type: "path",
    visible: true,
  };
};

const createVector = (id, name) => {
  return {
    id,
    name,
    parentId: "root",
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
    type: "vector",
    visible: true,
  };
};

const loadNodes = (editor: Editor, nodes) => {
  editor.document.load(createPunchFileFromNodes(nodes as never));
};

const getChildLabels = (editor: Editor, parentId: string) => {
  return editor.nodes
    .getChildIds(parentId)
    .map((nodeId) => editor.nodes.getLayerRow(nodeId)?.label);
};

describe("boolean operand labels", () => {
  test("subtracting sibling paths keeps their generated labels", () => {
    const editor = new Editor();

    loadNodes(editor, [
      createVector("vector", "Vector"),
      createRectPath("path-back", "vector", 120, 90),
      createRectPath("path-front", "vector", 80, 40),
    ]);
    expect(getChildLabels(editor, "vector")).toEqual(["Path 1", "Path 2"]);

    expect(editor.document.paths.subtract(["path-back", "path-front"])).toBe(
      true
    );

    const resultIds = editor.nodes.getChildIds("vector");

    expect(resultIds).not.toContain("path-back");
    expect(getChildLabels(editor, "vector")).toEqual(["Path 1", "Path 2"]);

    expect(editor.history.undo()).toBe(true);
    expect(getChildLabels(editor, "vector")).toEqual(["Path 1", "Path 2"]);
    expect(editor.history.redo()).toBe(true);
    expect(getChildLabels(editor, "vector")).toEqual(["Path 1", "Path 2"]);
  });

  test("a top-level boolean result keeps the bottom operand's layer name", () => {
    const editor = new Editor();

    loadNodes(editor, [
      createVector("vector-back", "Back Vector"),
      createRectPath("vector-back:path", "vector-back", 120, 90),
      createVector("vector-front", "Front Vector"),
      createRectPath("vector-front:path", "vector-front", 80, 40),
    ]);

    expect(editor.document.paths.unite(["vector-back", "vector-front"])).toBe(
      true
    );

    const [resultId] = editor.nodes.getChildIds("root");

    expect(editor.nodes.getLayerRow(resultId)?.label).toBe("Back Vector");
  });
});
