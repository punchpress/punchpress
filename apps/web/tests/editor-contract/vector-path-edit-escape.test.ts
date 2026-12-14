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
    id: "path-node",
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

const pressEscape = (editor: Editor) => {
  let prevented = false;

  const handled = editor.tools.handleCanvasShortcutKeyDown(
    {
      altKey: false,
      code: "Escape",
      ctrlKey: false,
      metaKey: false,
      preventDefault: () => {
        prevented = true;
      },
      shiftKey: false,
      target: null,
    },
    "escape"
  );

  return { handled, prevented };
};

describe("vector path edit escape", () => {
  test("escape clears a selected rounded corner before exiting path editing", () => {
    const editor = new Editor();
    const node = createPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });
    editor.document.paths.corners.setPointRadius(
      24,
      node.id,
      editor.tools.pathEditing.point
    );

    expect(pressEscape(editor)).toEqual({
      handled: true,
      prevented: true,
    });
    expect(editor.tools.pathEditing.nodeId).toBe(node.id);
    expect(editor.tools.pathEditing.point).toBeNull();
    expect(editor.tools.pathEditing.points).toEqual([]);
    expect(editor.selection.ids).toEqual([node.id]);

    expect(pressEscape(editor)).toEqual({
      handled: true,
      prevented: true,
    });
    expect(editor.tools.pathEditing.nodeId).toBeNull();
    expect(editor.selection.ids).toEqual([node.id]);
  });
});
