import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const addShape = (editor: Editor, point: { x: number; y: number }) => {
  editor.nodes.addShape(point, "polygon");
  return editor.selection.id as string;
};

// Default polygon shapes are 280 x 180, centered on the insertion point.
const createScene = () => {
  const editor = new Editor();
  const anchorId = addShape(editor, { x: 0, y: 0 });
  const movingId = addShape(editor, { x: 1000, y: 300 });
  return { anchorId, editor, movingId };
};

const dragBy = (editor: Editor, nodeId: string, offset, options = {}) => {
  const session = editor.selection.transform.beginDrag({ nodeId });
  editor.selection.transform.updateDrag(session, { offset, ...options });
  return session;
};

describe("Snap guides", () => {
  test("a dragged edge snaps to a nearby edge and guides every aligned line", () => {
    const { editor, movingId } = createScene();

    const session = dragBy(
      editor,
      movingId,
      { x: -997, y: -150 },
      { snap: true }
    );

    // Equal widths align left edges, centers, and right edges together.
    expect(editor.selection.snapGuides).toEqual([
      { axis: "x", end: 240, position: -140, start: -90 },
      { axis: "x", end: 240, position: 0, start: -90 },
      { axis: "x", end: 240, position: 140, start: -90 },
    ]);

    editor.selection.transform.endDrag(session);

    expect(editor.nodes.get(movingId)?.transform).toMatchObject({
      x: 0,
      y: 150,
    });
    expect(editor.selection.snapGuides).toEqual([]);
  });

  test("snapping matches centers as well as edges", () => {
    const { editor, movingId } = createScene();

    const session = dragBy(
      editor,
      movingId,
      { x: -600, y: -296 },
      { snap: true }
    );
    editor.selection.transform.endDrag(session);

    expect(editor.nodes.get(movingId)?.transform).toMatchObject({
      x: 400,
      y: 0,
    });
  });

  test("dragging with snapping off moves freely", () => {
    const { editor, movingId } = createScene();

    const session = dragBy(editor, movingId, { x: -997, y: -150 });

    expect(editor.selection.snapGuides).toEqual([]);
    editor.selection.transform.endDrag(session);
    expect(editor.nodes.get(movingId)?.transform).toMatchObject({
      x: 3,
      y: 150,
    });
  });

  test("a resize handle snaps to a neighbor's edge", () => {
    const editor = new Editor();
    addShape(editor, { x: 400, y: 0 });
    const nodeId = addShape(editor, { x: 0, y: 500 });
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: -140, y: 500 },
      handle: "e",
      nodeId,
      pointerCanvas: { x: 140, y: 500 },
    });

    editor.selection.transform.updateResize(session, {
      pointCanvas: { x: 263, y: 520 },
      preview: true,
      snap: true,
    });

    expect(editor.selection.snapGuides).toEqual([
      { axis: "x", end: 590, position: 260, start: -90 },
    ]);

    void editor.selection.transform.commitResize(session);

    expect(editor.nodes.getTransformFrame(nodeId)?.bounds).toMatchObject({
      maxX: 260,
      minX: -140,
    });
    expect(editor.selection.snapGuides).toEqual([]);
  });

  test("cancelling a snapped drag clears the guides", () => {
    const { editor, movingId } = createScene();
    const mark = editor.history.mark("resize");
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: 860, y: 300 },
      handle: "e",
      nodeId: movingId,
      pointerCanvas: { x: 1140, y: 300 },
    });

    editor.selection.transform.updateResize(session, {
      pointCanvas: { x: 1141, y: 300 },
      preview: true,
      snap: true,
    });
    editor.history.cancelGesture(mark);

    expect(editor.selection.snapGuides).toEqual([]);
  });
});

describe("Snapping toggle", () => {
  test("Shift+Command+; turns snapping off for later drags", () => {
    const { editor, movingId } = createScene();
    let prevented = false;

    editor.tools.handleCanvasShortcutKeyDown(
      {
        altKey: false,
        code: "Semicolon",
        ctrlKey: false,
        key: ":",
        metaKey: true,
        preventDefault: () => {
          prevented = true;
        },
        shiftKey: true,
        target: null,
      },
      ":"
    );

    expect(prevented).toBe(true);
    expect(editor.selection.snappingEnabled).toBe(false);

    const session = dragBy(
      editor,
      movingId,
      { x: -997, y: -150 },
      { snap: true }
    );
    editor.selection.transform.endDrag(session);

    expect(editor.nodes.get(movingId)?.transform).toMatchObject({
      x: 3,
      y: 150,
    });
  });
});

describe("Snap guides with a Shift axis lock", () => {
  test("a Shift-locked move follows the pointer exactly instead of snapping", () => {
    const { editor, movingId } = createScene();
    const before = editor.nodes.get(movingId)?.transform.x ?? 0;

    // Without the lock this offset snaps the left edges together (-997 → -1000).
    const session = dragBy(
      editor,
      movingId,
      { x: -997, y: 0 },
      { lockAxis: true, snap: true }
    );
    editor.selection.transform.endDrag(session);

    expect(editor.selection.snapGuides).toEqual([]);
    expect((editor.nodes.get(movingId)?.transform.x ?? 0) - before).toBe(-997);
  });
});
