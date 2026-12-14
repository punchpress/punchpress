import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import { resolveSelectionToolbarActions } from "../src/components/canvas/canvas-overlay/toolbar/actions";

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

const createShapeNode = (id: string, x: number, fill: string) => {
  return {
    appearance: createSolidAppearance({
      fill,
      stroke: "#111111",
      strokeWidth: 6,
    }),
    cornerRadius: 0,
    height: 120,
    id,
    parentId: "root",
    shape: "polygon" as const,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x,
      y: 220,
    },
    type: "shape" as const,
    visible: true,
    width: 120,
  };
};

const getPathToolbarState = (
  editor: Editor,
  nodeId: string,
  isPathEditing = true
) => {
  const selectedNode = editor.nodes.get(nodeId);
  const selectedPathPoint =
    editor.pathEditingPoints.length === 1 ? editor.pathEditingPoint : null;

  return {
    canBoolean: false,
    canEditPath: true,
    hasPathEditingMode: true,
    isPathEditing,
    selectedNode,
    selectedPathPoint,
    selectedPathPointCornerControlKind: selectedPathPoint
      ? editor.getPathPointCornerControl(nodeId, selectedPathPoint)?.kind ||
        null
      : null,
    selectedPathPoints: editor.pathEditingPoints,
    selectionBooleanOperations: {
      exclude: false,
      hasAny: false,
      intersect: false,
      subtract: false,
      unite: false,
    },
    selectionKey: "test",
    visibleSelectedNodeIds: [nodeId],
  };
};

const getBooleanToolbarState = (editor: Editor, nodeIds: string[]) => {
  const selectionBooleanOperations =
    editor.getSelectionBooleanOperations(nodeIds);

  return {
    canBoolean: selectionBooleanOperations.hasAny,
    canEditPath: false,
    hasPathEditingMode: false,
    isPathEditing: false,
    selectedNode: null,
    selectedPathPoint: null,
    selectedPathPoints: [],
    selectionBooleanOperations,
    selectionKey: nodeIds.join(","),
    visibleSelectedNodeIds: nodeIds,
  };
};

describe("selection toolbar actions", () => {
  test("does not expose a generic edit-mode toggle in the action bar", () => {
    const editor = new Editor();
    const shapeNode = createShapeNode("shape-node", 240, "#3366FF");
    const pathNode = createPathNode();

    editor.getState().loadNodes([shapeNode, pathNode]);

    const shapeActions = resolveSelectionToolbarActions(
      editor,
      getPathToolbarState(editor, shapeNode.id, false)
    );
    const pathActions = resolveSelectionToolbarActions(
      editor,
      getPathToolbarState(editor, pathNode.id, false)
    );

    expect(shapeActions.map((action) => action.id)).not.toContain(
      "toggle-path-editing"
    );
    expect(pathActions.map((action) => action.id)).not.toContain(
      "toggle-path-editing"
    );

    editor.selection.select(shapeNode.id);
    editor.startPathEditing(shapeNode.id);

    const activeShapeActions = resolveSelectionToolbarActions(
      editor,
      getPathToolbarState(editor, shapeNode.id)
    );

    expect(activeShapeActions.map((action) => action.id)).not.toContain(
      "toggle-path-editing"
    );
  });

  test("multi-point path selection exposes conversion actions instead of generic delete", () => {
    const editor = new Editor();
    const node = createPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.startPathEditing(node.id);
    editor.setPathEditingPoints([
      {
        contourIndex: 0,
        segmentIndex: 0,
      },
      {
        contourIndex: 0,
        segmentIndex: 1,
      },
    ]);

    const actions = resolveSelectionToolbarActions(
      editor,
      getPathToolbarState(editor, node.id)
    );
    const actionIds = actions.map((action) => action.id);

    expect(actionIds).toContain("delete-point");
    expect(actionIds).toContain("set-point-corner");
    expect(actionIds).toContain("set-point-smooth");
    expect(actionIds).toContain("clear-path-selection");
    expect(actionIds).not.toContain("delete-selection");

    actions.find((action) => action.id === "set-point-smooth")?.onSelect();

    const nextNode = editor.nodes.get(node.id);

    if (nextNode?.type !== "path") {
      throw new Error(
        "Expected the path node to remain after toolbar conversion."
      );
    }

    expect(nextNode.segments[0]?.pointType).toBe("smooth");
    expect(nextNode.segments[1]?.pointType).toBe("smooth");
  });

  test("detected rounded-corner selections suppress anchor point actions", () => {
    const editor = new Editor();
    const node = createPathNode();

    editor.getState().loadNodes([node]);
    editor.selection.select(node.id);
    editor.startPathEditing(node.id);
    editor.setPathEditingPoint({
      contourIndex: 0,
      segmentIndex: 0,
    });
    editor.setPathPointCornerRadius(24, node.id, editor.pathEditingPoint);

    const actions = resolveSelectionToolbarActions(
      editor,
      getPathToolbarState(editor, node.id)
    );

    expect(actions.map((action) => action.id)).toEqual([
      "clear-path-selection",
      "stop-path-editing",
    ]);

    actions.find((action) => action.id === "clear-path-selection")?.onSelect();

    expect(editor.pathEditingPoint).toBeNull();
    expect(editor.pathEditingPoints).toEqual([]);
  });

  test("multi-selection exposes icon-only boolean actions in the shared action bar", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        createShapeNode("shape-back", 180, "#3366FF"),
        createShapeNode("shape-front", 240, "#FF3366"),
      ]);
    editor.selection.set(["shape-back", "shape-front"]);

    const actions = resolveSelectionToolbarActions(
      editor,
      getBooleanToolbarState(editor, ["shape-back", "shape-front"])
    );
    const actionIds = actions.map((action) => action.id);

    expect(actionIds.slice(0, 4)).toEqual([
      "unite-selection",
      "subtract-selection",
      "intersect-selection",
      "exclude-selection",
    ]);
    expect(
      actions
        .filter((action) => action.id !== "delete-selection")
        .every((action) => action.isIconOnly === true)
    ).toBe(true);

    actions.find((action) => action.id === "unite-selection")?.onSelect();

    const vectorNodes = editor.nodes.all.filter(
      (node) => node.type === "vector"
    );

    expect(vectorNodes).toHaveLength(1);
    expect(editor.selection.ids).toEqual([vectorNodes[0]?.id]);
  });
});
