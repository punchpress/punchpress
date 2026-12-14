import { describe, expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

// A 280×180 shape centred on (2250, 2700): its box spans x 2110–2390 and
// y 2610–2790.
const createEditorWithShape = () => {
  const editor = new Editor();
  editor.nodes.insert([{ ...createDefaultShapeNode(), id: "shape" }]);
  return editor;
};

const clickWithCommentTool = (editor: Editor, point, altKey = false) => {
  editor.tools.setActive("comment");
  editor.collaboration.closeComments();
  const session = editor.tools.dispatchCanvasPointerDown({ event: {}, point });
  session.complete({ altKey, dragDistancePx: 0, point });
  return editor.getState().comments.pending?.anchor;
};

const pinOf = (editor: Editor, threadId: string) => {
  const pin = editor.collaboration
    .getCommentPins()
    .find((p) => p.thread.id === threadId);
  return pin ? { x: Math.round(pin.x), y: Math.round(pin.y) } : null;
};

// A 40×40 filled path centred on (300, 300) inside `parentId`.
const vectorSquare = (id: string, parentId: string) => ({
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill",
        opacity: 1,
        paint: { color: "#0000ff", kind: "solid" },
      },
    ],
    strokes: [],
  },
  closed: true,
  fillRule: "nonzero",
  id,
  parentId,
  segments: [
    { x: -20, y: -20 },
    { x: 20, y: -20 },
    { x: 20, y: 20 },
    { x: -20, y: 20 },
  ].map((point) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point,
    pointType: "corner",
  })),
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 300, y: 300 },
  type: "path",
  visible: true,
});

describe("comment node anchors", () => {
  test("a pin rides its node through move and rotate, survives delete, and re-attaches on undo", () => {
    const editor = createEditorWithShape();
    const anchor = clickWithCommentTool(editor, { x: 2390, y: 2700 }, true);

    expect(anchor).toEqual({
      isPrecise: true,
      shapeId: "shape",
      type: "shape",
      x: 1,
      y: 0.5,
    });

    const undosBefore = editor.history.getNumUndos();
    const threadId = editor.collaboration.postComment(
      anchor,
      "Tighten this edge"
    );
    editor.collaboration.closeComments();

    expect(editor.history.getNumUndos()).toBe(undosBefore);
    expect(pinOf(editor, threadId)).toEqual({ x: 2390, y: 2700 });

    editor.nodes.updateMany(["shape"], (node) => ({
      ...node,
      transform: { ...node.transform, x: node.transform.x + 100 },
    }));
    expect(pinOf(editor, threadId)).toEqual({ x: 2490, y: 2700 });

    editor.nodes.updateMany(["shape"], (node) => ({
      ...node,
      transform: { ...node.transform, rotation: 90 },
    }));
    expect(pinOf(editor, threadId)).toEqual({ x: 2350, y: 2840 });

    editor.selection.select("shape");
    editor.nodes.deleteSelected();

    expect(editor.store.get(threadId)).toMatchObject({
      anchor: { type: "point", x: 2350, y: 2840 },
    });

    editor.history.undo();

    expect(editor.store.get(threadId)).toMatchObject({
      anchor: { shapeId: "shape", type: "shape", x: 1, y: 0.5 },
    });
    expect(pinOf(editor, threadId)).toEqual({ x: 2350, y: 2840 });
  });

  test("deleting an artboard converts pins on its layers to points", () => {
    const editor = new Editor();
    const artboard = { ...createDefaultArtboardNode(), id: "board" };
    editor.nodes.insert([
      artboard,
      { ...createDefaultShapeNode(), id: "inner", parentId: "board" },
    ]);
    const onBoard = clickWithCommentTool(editor, { x: 100, y: 100 });
    const onInner = clickWithCommentTool(editor, { x: 2250, y: 2700 });

    expect(onBoard).toMatchObject({ shapeId: "board", type: "shape" });
    expect(onInner).toMatchObject({ shapeId: "inner", type: "shape" });

    const boardThread = editor.collaboration.postComment(
      onBoard,
      "Background too bright"
    );
    const innerThread = editor.collaboration.postComment(
      onInner,
      "Shape off centre"
    );

    editor.selection.select("board");
    editor.nodes.deleteSelected();

    expect(editor.store.get(boardThread)).toMatchObject({
      anchor: { type: "point" },
    });
    expect(editor.store.get(innerThread)).toMatchObject({
      anchor: { type: "point" },
    });
  });

  test("a click on empty canvas pins a point and a drag pins a region", () => {
    const editor = createEditorWithShape();

    expect(clickWithCommentTool(editor, { x: -50, y: -60 })).toEqual({
      type: "point",
      x: -50,
      y: -60,
    });

    editor.collaboration.closeComments();
    const session = editor.tools.dispatchCanvasPointerDown({
      event: {},
      point: { x: 300, y: 200 },
    });
    session.update({ dragDistancePx: 40, point: { x: 100, y: 260 } });

    expect(editor.getState().comments.regionDraft).toEqual({
      h: 60,
      w: 200,
      x: 100,
      y: 200,
    });

    session.complete({ dragDistancePx: 40, point: { x: 100, y: 260 } });

    expect(editor.getState().comments).toMatchObject({
      pending: {
        anchor: {
          h: 60,
          pinX: 0,
          pinY: 1,
          type: "region",
          w: 200,
          x: 100,
          y: 200,
        },
      },
      regionDraft: null,
    });
  });

  // The vector doubles its width about its centre (300, 300), so the path's
  // right edge (local x 320) draws at x 340.
  test("a pin on a path inside a scaled vector follows the vector", () => {
    const editor = new Editor();
    editor.getState().loadNodes([
      {
        id: "vector",
        name: "Vector",
        parentId: "root",
        transform: { rotation: 0, scaleX: 2, scaleY: 1, x: 0, y: 0 },
        type: "vector",
        visible: true,
      },
      vectorSquare("vector-path", "vector"),
    ]);

    const threadId = editor.collaboration.postComment(
      { isPrecise: true, shapeId: "vector-path", type: "shape", x: 1, y: 0.5 },
      "Round this corner"
    );
    const pin = editor.collaboration
      .getCommentPins()
      .find((p) => p.thread.id === threadId);

    expect({ x: Math.round(pin.x), y: Math.round(pin.y) }).toEqual({
      x: 340,
      y: 300,
    });
  });

  test("deleting a layer keeps each fanned-out pin where it was drawn", () => {
    const editor = createEditorWithShape();
    const threadIds = [1, 2, 3].map(() => {
      const anchor = clickWithCommentTool(editor, { x: 2250, y: 2700 });
      return editor.collaboration.postComment(anchor, "Fix");
    });
    const drawn = editor.collaboration
      .getCommentPins()
      .map((pin) => ({ x: pin.x, y: pin.y }));

    expect(new Set(drawn.map((point) => point.x)).size).toBe(3);

    editor.selection.select("shape");
    editor.nodes.deleteSelected();

    expect(
      threadIds.map((id) => {
        const { x, y } = editor.store.get(id).anchor;
        return { x, y };
      })
    ).toEqual(drawn);
  });
});
