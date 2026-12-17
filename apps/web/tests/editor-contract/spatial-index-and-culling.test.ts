import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultGroupNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

const makeArtboard = (id: string, x: number, y: number) => ({
  ...createDefaultArtboardNode(id),
  height: 500,
  id,
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y },
  width: 500,
});

const makeShape = (id: string, parentId: string, x: number, y: number) => ({
  ...createDefaultShapeNode("polygon"),
  height: 80,
  id,
  parentId,
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y },
  width: 80,
});

const makeBounds = (
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
) => ({
  height: maxY - minY,
  maxX,
  maxY,
  minX,
  minY,
  width: maxX - minX,
});

describe("spatial index and render tree culling", () => {
  test("queries intersecting artboards, nodes, and points and invalidates on node move", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        makeArtboard("art-1", 0, 0),
        makeShape("s-1", "art-1", 100, 100),
        makeArtboard("art-2", 4000, 0),
        makeShape("s-2", "art-2", 4100, 100),
      ] as never);

    const index = editor.nodes.getSpatialIndex();

    expect(index.queryArtboardIds(makeBounds(-100, -100, 800, 800))).toEqual([
      "art-1",
    ]);
    expect(index.queryBounds(makeBounds(-100, -100, 800, 800)).has("s-1")).toBe(
      true
    );
    expect(index.queryBounds(makeBounds(-100, -100, 800, 800)).has("s-2")).toBe(
      false
    );
    expect(index.queryPoint({ x: 4100, y: 100 }).has("s-2")).toBe(true);
    expect(editor.nodes.getSpatialIndex()).toBe(index);

    editor.nodes.update("s-2", {
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 200, y: 200 },
    });

    const refreshed = editor.nodes.getSpatialIndex();
    expect(refreshed).not.toBe(index);
    expect(
      refreshed.queryBounds(makeBounds(-100, -100, 800, 800)).has("s-2")
    ).toBe(true);
  });

  test("culls off-screen artboards and leaves while pinning selected nodes and sharing unchanged layers", () => {
    const editor = new Editor();

    editor
      .getState()
      .loadNodes([
        makeArtboard("art-1", 0, 0),
        makeShape("s-1", "art-1", 100, 100),
        makeArtboard("art-2", 2000, 0),
        makeShape("s-2", "art-2", 2100, 100),
        makeArtboard("art-3", 5000, 0),
        makeShape("s-3", "art-3", 5100, 100),
      ] as never);

    const firstBounds = makeBounds(-50, -50, 900, 900);
    const first = editor.nodes.getCulledRenderTree(firstBounds);

    expect(first.items.map((item) => item.nodeId)).toEqual(["art-1"]);
    expect(first.placedNodeIds).toEqual(["s-1"]);

    const withPinned = editor.nodes.getCulledRenderTree(
      firstBounds,
      new Set(["s-3"]),
      first
    );

    expect(withPinned.items.map((item) => item.nodeId)).toEqual([
      "art-1",
      "art-3",
    ]);
    expect(withPinned.placedNodeIds).toEqual(["s-1", "s-3"]);
    expect(withPinned.items[0]).toBe(first.items[0]);

    const panned = editor.nodes.getCulledRenderTree(
      makeBounds(0, 0, 2600, 900),
      new Set(),
      first
    );

    expect(panned.items.map((item) => item.nodeId)).toEqual(["art-1", "art-2"]);
    expect(panned.items[0]).toBe(first.items[0]);
  });

  test("keeps filtered group layers intact when intersecting", () => {
    const editor = new Editor();

    editor.getState().loadNodes([
      {
        ...createDefaultGroupNode(),
        effects: [
          {
            blur: 8,
            color: "#000000",
            enabled: true,
            id: "fx-1",
            kind: "drop-shadow",
            opacity: 0.4,
            x: 4,
            y: 4,
          },
        ],
        id: "fx-group",
        name: "FX Group",
        parentId: "root",
      },
      makeShape("near", "fx-group", 100, 100),
      makeShape("far", "fx-group", 1800, 100),
    ] as never);

    const culled = editor.nodes.getCulledRenderTree(makeBounds(0, 0, 500, 500));

    expect(culled.items.map((item) => item.nodeId)).toEqual(["fx-group"]);
    expect(culled.placedNodeIds).toEqual(["near", "far"]);
  });
});
