import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";

const createVectorNodes = () => {
  return [
    {
      id: "vector-container",
      name: "Vector",
      parentId: "root",
      transform: {
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        x: 0,
        y: 0,
      },
      type: "vector" as const,
      visible: true,
    },
    {
      closed: true,
      appearance: createSolidAppearance({
        fill: "#ffffff",
        stroke: "#000000",
        strokeWidth: 12,
      }),
      fillRule: "nonzero" as const,
      id: "vector-path",
      parentId: "vector-container",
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
    },
  ];
};

const pressCanvasKey = (
  editor: Editor,
  key: string,
  { code = key, shiftKey = false }: { code?: string; shiftKey?: boolean } = {}
) => {
  let prevented = false;

  const event = {
    altKey: false,
    code,
    ctrlKey: false,
    key,
    metaKey: false,
    preventDefault: () => {
      prevented = true;
    },
    shiftKey,
    target: null,
  };

  return {
    handled: editor.tools.handleCanvasShortcutKeyDown(event, key.toLowerCase()),
    prevented,
  };
};

describe("path point move selection", () => {
  test("moveSelectedPathPointsBy moves all selected path anchors together", () => {
    const editor = new Editor();
    const [containerNode, pathNode] = createVectorNodes();

    editor.getState().loadNodes([containerNode, pathNode]);
    editor.selection.select(containerNode.id);
    editor.tools.pathEditing.start(containerNode.id);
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

    expect(editor.document.paths.points.moveSelectedBy({ x: 24, y: 18 })).toBe(
      true
    );

    const nextNode = editor.nodes.get(pathNode.id);

    if (nextNode?.type !== "path") {
      throw new Error("Expected the path node to remain after moving points.");
    }

    expect(nextNode.segments[0]?.point).toEqual({
      x: -96,
      y: -72,
    });
    expect(nextNode.segments[1]?.point).toEqual({
      x: 144,
      y: -72,
    });
    expect(nextNode.segments[2]?.point).toEqual({
      x: 120,
      y: 90,
    });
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

  test("nudging a rotated and scaled path moves only the selected edge in canvas units", () => {
    const editor = new Editor();
    const [container, path] = createVectorNodes();
    path.transform.rotation = 90;
    path.transform.scaleY = 2;
    editor.getState().loadNodes([container, path]);
    editor.selection.select(container.id);
    editor.tools.pathEditing.start(container.id);
    editor.tools.pathEditing.setPoints([
      { contourIndex: 0, segmentIndex: 0 },
      { contourIndex: 0, segmentIndex: 1 },
    ]);
    const before = editor.nodes.getWorldBounds(path.id);

    pressCanvasKey(editor, "ArrowRight", { shiftKey: true });

    const after = editor.nodes.getWorldBounds(path.id);
    expect(after.maxX).toBeCloseTo(before.maxX + 10);
    expect(after.minX).toBeCloseTo(before.minX);
    expect(after.minY).toBeCloseTo(before.minY);
    expect(after.maxY).toBeCloseTo(before.maxY);
  });

  for (const action of ["delete", "deleteMany"] as const) {
    test(`${action} keeps the other anchors of a rotated open path in place`, () => {
      const editor = new Editor();
      const [container, path] = createVectorNodes();
      path.closed = false;
      path.appearance = createSolidAppearance({ fill: "#ffffff" });
      path.transform.rotation = 90;
      path.segments = path.segments.slice(0, 3);
      path.segments[1].point = { x: 0, y: 0 };
      editor.getState().loadNodes([container, path]);
      const before = editor.nodes.getWorldBounds(path.id);
      const first = { contourIndex: 0, segmentIndex: 0 };
      if (action === "delete")
        editor.document.paths.points.delete(path.id, first);
      else editor.document.paths.points.deleteMany(path.id, [first]);
      const after = editor.nodes.getWorldBounds(path.id);
      expect(after.minX).toBeCloseTo(before.minX);
      expect(after.maxY).toBeCloseTo(before.maxY);
      expect(after.maxX).toBeCloseTo(320);
      expect(after.minY).toBeCloseTo(220);
      editor.history.undo();
      expect(editor.nodes.getWorldBounds(path.id)).toEqual(before);
    });
  }

  test("arrow keys nudge all selected path anchors by one unit", () => {
    const editor = new Editor();
    const [containerNode, pathNode] = createVectorNodes();

    editor.getState().loadNodes([containerNode, pathNode]);
    editor.selection.select(containerNode.id);
    editor.tools.pathEditing.start(containerNode.id);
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

    const result = pressCanvasKey(editor, "ArrowRight", {
      code: "ArrowRight",
    });

    expect(result).toEqual({
      handled: true,
      prevented: true,
    });

    const nextNode = editor.nodes.get(pathNode.id);

    if (nextNode?.type !== "path") {
      throw new Error("Expected the path node to remain after nudging.");
    }

    expect(nextNode.segments[0]?.point).toEqual({
      x: -119,
      y: -90,
    });
    expect(nextNode.segments[1]?.point).toEqual({
      x: 121,
      y: -90,
    });
  });

  test("shift-arrow nudges all selected path anchors by ten units", () => {
    const editor = new Editor();
    const [containerNode, pathNode] = createVectorNodes();

    editor.getState().loadNodes([containerNode, pathNode]);
    editor.selection.select(containerNode.id);
    editor.tools.pathEditing.start(containerNode.id);
    editor.tools.pathEditing.setPoints([
      {
        contourIndex: 0,
        segmentIndex: 2,
      },
      {
        contourIndex: 0,
        segmentIndex: 3,
      },
    ]);

    const result = pressCanvasKey(editor, "ArrowUp", {
      code: "ArrowUp",
      shiftKey: true,
    });

    expect(result).toEqual({
      handled: true,
      prevented: true,
    });

    const nextNode = editor.nodes.get(pathNode.id);

    if (nextNode?.type !== "path") {
      throw new Error("Expected the path node to remain after nudging.");
    }

    expect(nextNode.segments[2]?.point).toEqual({
      x: 120,
      y: 80,
    });
    expect(nextNode.segments[3]?.point).toEqual({
      x: -120,
      y: 80,
    });
  });
});
