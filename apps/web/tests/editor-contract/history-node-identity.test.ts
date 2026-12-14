import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultGroupNode,
  createDefaultPathNode,
  Editor,
} from "@punchpress/engine";

const contour = (x: number) => ({
  closed: true,
  segments: [
    { point: { x, y: 0 } },
    { point: { x: x + 10, y: 0 } },
    { point: { x: x + 10, y: 10 } },
  ],
});

// A two-contour path, already in the normalized shape (primary contour
// mirrored into `segments` and `closed`).
const path = (id: string, parentId: string, x: number) => {
  const contours = [contour(0), contour(20)];

  return {
    ...createDefaultPathNode(parentId),
    closed: true,
    contours,
    id,
    segments: contours[0].segments,
    transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 0 },
  };
};

const group = (id: string, parentId: string) => ({
  ...createDefaultGroupNode(),
  id,
  name: id,
  parentId,
});

const LEAF_IDS = ["a1", "a2", "b1", "b2"];

const loadScene = () => {
  const editor = new Editor();

  editor
    .getState()
    .loadNodes([
      { ...createDefaultArtboardNode("Print"), id: "art" },
      group("ga", "art"),
      path("a1", "ga", 0),
      path("a2", "ga", 40),
      group("gb", "art"),
      path("b1", "gb", 80),
      path("b2", "gb", 120),
    ] as never);

  return editor;
};

const getNodes = (editor: Editor, nodeIds: string[]) => {
  return nodeIds.map((nodeId) => editor.nodes.get(nodeId));
};

const getArtRevisions = (editor: Editor, nodeIds: string[]) => {
  return nodeIds.map((nodeId) => editor.nodes.getArtRevision(nodeId));
};

describe("history node identity", () => {
  test("loading keeps an already normalized path node", () => {
    const editor = new Editor();

    editor.getState().loadNodes([path("p", "root", 0)] as never);
    const loaded = editor.nodes.get("p");
    editor.getState().loadNodes([loaded] as never);

    expect(editor.nodes.get("p")).toBe(loaded);
  });

  test("loading still mirrors a legacy segments patch into contours", () => {
    const editor = new Editor();
    const segments = contour(0).segments;

    editor.getState().loadNodes([
      {
        ...createDefaultPathNode("root"),
        closed: false,
        contours: undefined,
        id: "legacy",
        segments,
      },
    ] as never);

    expect(editor.nodes.get("legacy")?.contours).toEqual([
      { closed: false, segments },
    ]);
  });

  test("undo and redo of a reorder keep untouched nodes and their art", () => {
    const editor = loadScene();
    const nodesBefore = getNodes(editor, LEAF_IDS);
    const revisionsBefore = getArtRevisions(editor, LEAF_IDS);

    editor.nodes.bringToFront("ga");
    expect(editor.nodes.getChildIds("art")).toEqual(["gb", "ga"]);

    const nodesAfter = getNodes(editor, LEAF_IDS);

    expect(nodesAfter).toEqual(nodesBefore);
    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.getChildIds("art")).toEqual(["ga", "gb"]);
    getNodes(editor, LEAF_IDS).forEach((node, index) => {
      expect(node).toBe(nodesBefore[index]);
    });
    expect(getArtRevisions(editor, ["b1", "b2"])).toEqual(
      revisionsBefore.slice(2)
    );

    expect(editor.history.redo()).toBe(true);
    expect(editor.nodes.getChildIds("art")).toEqual(["gb", "ga"]);
    getNodes(editor, LEAF_IDS).forEach((node, index) => {
      expect(node).toBe(nodesAfter[index]);
    });
  });

  test("undoing a move restores the original node objects", () => {
    const editor = loadScene();
    const [before, untouched] = getNodes(editor, ["a1", "b1"]);

    editor.selection.setFocusedGroup("ga");
    editor.selection.set(["a1"]);
    editor.selection.transform.moveBy({ x: 15, y: 0 });

    const moved = editor.nodes.get("a1");

    expect(moved?.transform.x).toBe(15);
    expect(moved?.contours).toBe(before?.contours);
    expect(editor.nodes.get("b1")).toBe(untouched);

    editor.history.undo();
    expect(editor.nodes.get("a1")).toBe(before);
    expect(editor.nodes.get("b1")).toBe(untouched);
    expect(editor.selection.ids).toEqual(["a1"]);
  });

  test("an update that changes no values records no history step", () => {
    const editor = loadScene();

    editor.nodes.updateMany(LEAF_IDS, () => ({}));
    editor.nodes.update("a1", (node) => ({
      contours: node.contours.map((entry) => ({ ...entry })),
    }));

    expect(editor.history.canUndo).toBe(false);
  });

  test("a change nested inside a shared-shape field is recorded", () => {
    const editor = loadScene();
    const before = editor.nodes.get("a1");

    editor.nodes.update("a1", (node) => ({
      contours: [{ ...node.contours[0], closed: false }, node.contours[1]],
    }));

    expect(editor.history.canUndo).toBe(true);
    editor.history.undo();
    expect(editor.nodes.get("a1")).toBe(before);
  });

  test("undo restores the surviving part of the selection", () => {
    const editor = loadScene();

    editor.selection.set(["ga", "gb"]);
    editor.nodes.group();

    const groupId = editor.selection.ids[0];

    expect(editor.nodes.getChildIds("art")).toEqual([groupId]);
    editor.history.undo();
    expect(editor.nodes.getChildIds("art")).toEqual(["ga", "gb"]);
    expect(editor.selection.ids).toEqual([]);

    editor.selection.set(["gb", "ga"]);
    editor.nodes.bringToFront("ga");
    editor.history.undo();
    expect(editor.selection.ids).toEqual(["gb", "ga"]);
  });
});
