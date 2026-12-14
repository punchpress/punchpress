import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const solid = (color: string) => ({
  fills: [
    { enabled: true, id: "fill", opacity: 1, paint: { color, kind: "solid" } },
  ],
  strokes: [],
});

const createPathNode = (
  id: string,
  points: { x: number; y: number }[],
  { parentId = "root", x = 0, y = 0 } = {}
) => ({
  appearance: solid("#0000ff"),
  closed: true,
  fillRule: "nonzero",
  id,
  parentId,
  segments: points.map((point) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point,
    pointType: "corner",
  })),
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y },
  type: "path",
  visible: true,
});

const square = (id: string, x: number, y: number, parentId = "root") =>
  createPathNode(
    id,
    [
      { x: -20, y: -20 },
      { x: 20, y: -20 },
      { x: 20, y: 20 },
      { x: -20, y: 20 },
    ],
    { parentId, x, y }
  );

// An L whose bounds span 200–400 but whose middle (300, 300) is empty.
const lShape = (id: string) =>
  createPathNode(
    id,
    [
      { x: -100, y: -100 },
      { x: 100, y: -100 },
      { x: 100, y: -80 },
      { x: -80, y: -80 },
      { x: -80, y: 100 },
      { x: -100, y: 100 },
    ],
    { x: 300, y: 300 }
  );

const press = (editor: Editor, point, event = {}) => {
  editor.tools.setActive("comment");
  editor.collaboration.closeComments();
  return editor.tools.dispatchCanvasPointerDown({ event, point });
};

const click = (editor: Editor, point, altKey = false) => {
  press(editor, point).complete({ altKey, dragDistancePx: 0, point });
  return editor.getState().comments.pending?.anchor;
};

describe("comment tool presses", () => {
  test("only the primary button places a comment", () => {
    const editor = new Editor();

    expect(press(editor, { x: 0, y: 0 }, { button: 2 })).toBeNull();
    expect(press(editor, { x: 0, y: 0 }, { button: 1 })).toBeNull();
    expect(editor.getState().comments.pending).toBeNull();
  });

  test("painted artwork below wins over an upper layer's empty bounds", () => {
    const editor = new Editor();
    editor.getState().loadNodes([square("below", 300, 300), lShape("upper")]);

    expect(click(editor, { x: 300, y: 300 })).toMatchObject({
      shapeId: "below",
    });
  });

  test("a drag that ends flat or back at its start is a click", () => {
    const editor = new Editor();
    const start = { x: -50, y: -60 };

    const backToStart = press(editor, start);
    backToStart.update({ dragDistancePx: 40, point: { x: 0, y: 0 } });
    backToStart.complete({ dragDistancePx: 0, point: start });

    expect(editor.getState().comments.pending?.anchor).toEqual({
      type: "point",
      ...start,
    });

    const flat = press(editor, start);
    flat.complete({ dragDistancePx: 40, point: { x: -10, y: -60 } });

    expect(editor.getState().comments.pending?.anchor).toEqual({
      type: "point",
      ...start,
    });
  });
});
