import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";

describe("vector layer moves", () => {
  test("moving a path into a different vector deletes the emptied source vector", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      {
        id: "source-vector",
        name: "Source Vector",
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "vector",
        visible: true,
      },
      {
        closed: true,
        appearance: createSolidAppearance({
          fill: "#ffffff",
          stroke: "#000000",
          strokeWidth: 3,
        }),
        fillRule: "nonzero",
        id: "source-path",
        parentId: "source-vector",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 0, y: 0 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 120, y: 0 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 120, y: 80 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 180,
          y: 180,
        },
        type: "path",
        visible: true,
      },
      {
        id: "target-vector",
        name: "Target Vector",
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "vector",
        visible: true,
      },
    ]);

    editor.selection.setFocusedGroup("source-vector");
    editor.selection.select("source-path");
    editor.nodes.moveToParent("source-path", "target-vector");

    expect(editor.nodes.get("source-path")?.parentId).toBe("target-vector");
    expect(editor.nodes.get("source-vector")).toBeNull();
    expect(editor.nodes.getChildIds("target-vector")).toEqual(["source-path"]);
    expect(editor.selection.ids).toEqual(["source-path"]);
  });
});
