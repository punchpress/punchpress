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

const createOpenLineContour = () => {
  return {
    closed: false,
    segments: [
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 0, y: 0 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 120, y: 0 },
        pointType: "corner" as const,
      },
      {
        handleIn: { x: 0, y: 0 },
        handleOut: { x: 0, y: 0 },
        point: { x: 240, y: 0 },
        pointType: "corner" as const,
      },
    ],
  };
};

const createPathNode = (contour) => {
  return {
    closed: contour.closed,
    appearance: createSolidAppearance({
      fill: "#ffffff",
      stroke: "#000000",
      strokeWidth: 8,
    }),
    fillRule: "nonzero" as const,
    id: "vector-node",
    parentId: "root",
    segments: contour.segments,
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

describe("vector point delete", () => {
  test("delete removes the selected closed-path point instead of deleting the node", () => {
    const editor = new Editor();
    const node = createPathNode(createRectangleContour());

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 1,
    });

    const result = pressDelete(editor);

    expect(result).toEqual({
      handled: true,
      prevented: true,
    });

    const nextNode = editor.nodes.get(node.id);

    if (nextNode?.type !== "path") {
      throw new Error("Expected the path node to remain after point delete.");
    }

    expect(nextNode.closed).toBe(true);
    expect(nextNode.segments).toHaveLength(3);
    expect(editor.selection.id).toBe(node.id);
    expect(editor.tools.pathEditing.nodeId).toBe(node.id);
    expect(editor.tools.pathEditing.point).toEqual({
      contourIndex: 0,
      segmentIndex: 1,
    });
  });

  test("delete removes the selected open-path endpoint and keeps the contour open", () => {
    const editor = new Editor();
    const node = createPathNode(createOpenLineContour());

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 2,
    });

    pressDelete(editor);

    const nextNode = editor.nodes.get(node.id);

    if (nextNode?.type !== "path") {
      throw new Error(
        "Expected the path node to remain after endpoint delete."
      );
    }

    expect(nextNode.closed).toBe(false);
    expect(nextNode.segments).toHaveLength(2);
    expect(nextNode.segments[1]?.point).toEqual({ x: 120, y: 0 });
    expect(editor.tools.pathEditing.point).toEqual({
      contourIndex: 0,
      segmentIndex: 1,
    });
  });

  test("delete removes the path when deleting the selected points leaves no valid editable shape", () => {
    const editor = new Editor();
    const node = createPathNode(createRectangleContour());

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoints(
      [
        {
          contourIndex: 0,
          segmentIndex: 1,
        },
        {
          contourIndex: 0,
          segmentIndex: 2,
        },
      ],
      {
        contourIndex: 0,
        segmentIndex: 2,
      }
    );

    const result = pressDelete(editor);

    expect(result).toEqual({
      handled: true,
      prevented: true,
    });

    expect(editor.nodes.get(node.id)).toBeNull();
    expect(editor.selection.id).toBeNull();
    expect(editor.tools.pathEditing.nodeId).toBeNull();
    expect(editor.tools.pathEditing.points).toEqual([]);
    expect(editor.tools.pathEditing.point).toBeNull();
  });

  test("delete removes the vector node when its last remaining point is deleted", () => {
    const editor = new Editor();
    const node = createPathNode({
      closed: false,
      segments: [
        {
          handleIn: { x: 0, y: 0 },
          handleOut: { x: 0, y: 0 },
          point: { x: 0, y: 0 },
          pointType: "corner" as const,
        },
      ],
    });

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.tools.pathEditing.start(node.id);
    editor.tools.pathEditing.setPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });

    pressDelete(editor);

    expect(editor.nodes.get(node.id)).toBeNull();
    expect(editor.selection.id).toBeNull();
    expect(editor.tools.pathEditing.nodeId).toBeNull();
    expect(editor.tools.pathEditing.point).toBeNull();
  });
});
