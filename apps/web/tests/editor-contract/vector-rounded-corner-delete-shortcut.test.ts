import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";

const createRectangleContour = () => {
  return {
    closed: true,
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
  };
};

const createVectorNode = () => {
  return {
    contours: [createRectangleContour()],
    appearance: createSolidAppearance({
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidth: 8,
    }),
    fillRule: "nonzero" as const,
    id: "vector-node",
    parentId: "root",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 320,
      y: 220,
    },
    type: "vector" as const,
    visible: true,
  };
};

const pressDelete = (editor: Editor) => {
  let prevented = false;

  const handled = editor.tools.handleCanvasShortcutKeyDown(
    {
      altKey: false,
      code: "Delete",
      ctrlKey: false,
      metaKey: false,
      preventDefault: () => {
        prevented = true;
      },
      shiftKey: false,
      target: null,
    },
    "delete"
  );

  return { handled, prevented };
};

describe("vector rounded-corner delete shortcut", () => {
  test("delete does not remove a detected live rounded corner selection", () => {
    const editor = new Editor();
    const node = createVectorNode();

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

    const beforeDelete = JSON.stringify(editor.nodes.get(node.id));
    const result = pressDelete(editor);

    expect(result).toEqual({
      handled: true,
      prevented: true,
    });
    expect(JSON.stringify(editor.nodes.get(node.id))).toBe(beforeDelete);
    expect(editor.tools.pathEditing.point).toEqual({
      contourIndex: 0,
      segmentIndex: 0,
    });
  });
});
