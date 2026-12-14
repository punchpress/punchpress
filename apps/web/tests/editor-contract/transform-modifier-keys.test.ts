import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const addShape = (editor: Editor, point = { x: 0, y: 0 }) => {
  editor.nodes.addShape(point, "polygon");
  return editor.selection.id as string;
};

const getBounds = (editor: Editor, nodeId: string) => {
  return editor.nodes.getTransformFrame(nodeId)?.bounds;
};

const getCenter = (bounds) => ({
  x: (bounds.minX + bounds.maxX) / 2,
  y: (bounds.minY + bounds.maxY) / 2,
});

describe("Transform modifier keys", () => {
  test("Option resizes a shape from its center", () => {
    const editor = new Editor();
    const nodeId = addShape(editor);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: -140, y: -90 },
      handle: "se",
      nodeId,
      pointerCanvas: { x: 140, y: 90 },
    });

    editor.selection.transform.updateResize(session, {
      fromCenter: true,
      pointCanvas: { x: 180, y: 110 },
      preview: true,
    });
    void editor.selection.transform.commitResize(session);

    expect(getBounds(editor, nodeId)).toMatchObject({
      maxX: 180,
      maxY: 110,
      minX: -180,
      minY: -110,
    });
  });

  test("Option+Shift resizes from the center and keeps proportions", () => {
    const editor = new Editor();
    const nodeId = addShape(editor);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: -140, y: -90 },
      handle: "se",
      nodeId,
      pointerCanvas: { x: 140, y: 90 },
    });

    editor.selection.transform.updateResize(session, {
      fromCenter: true,
      pointCanvas: { x: 280, y: 100 },
      preserveAspectRatio: true,
      preview: true,
    });
    void editor.selection.transform.commitResize(session);

    const bounds = getBounds(editor, nodeId);
    expect(bounds?.width).toBeCloseTo(560, 1);
    expect(bounds?.height).toBeCloseTo(360, 1);
    expect(getCenter(bounds)).toEqual({ x: 0, y: 0 });
  });

  test("releasing Option mid-drag returns to the opposite-corner anchor", () => {
    const editor = new Editor();
    const nodeId = addShape(editor);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: -140, y: -90 },
      handle: "se",
      nodeId,
      pointerCanvas: { x: 140, y: 90 },
    });
    const pointCanvas = { x: 180, y: 110 };

    editor.selection.transform.updateResize(session, {
      fromCenter: true,
      pointCanvas,
      preview: true,
    });
    editor.selection.transform.updateResize(session, {
      pointCanvas,
      preview: true,
    });
    void editor.selection.transform.commitResize(session);

    expect(getBounds(editor, nodeId)).toMatchObject({
      maxX: 180,
      maxY: 110,
      minX: -140,
      minY: -90,
    });
  });

  test("Option scales text from its center", () => {
    const editor = new Editor();
    editor.nodes.addText({ x: 500, y: 500 });
    editor.tools.textEditing.finalize();
    const nodeId = editor.selection.id as string;
    const before = getBounds(editor, nodeId);
    const center = getCenter(before);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: before.minX, y: before.minY },
      direction: [1, 1],
      nodeId,
      pointerCanvas: { x: before.maxX, y: before.maxY },
    });

    editor.selection.transform.updateResize(session, {
      fromCenter: true,
      pointCanvas: {
        x: center.x + (before.maxX - center.x) * 2,
        y: center.y + (before.maxY - center.y) * 2,
      },
    });
    void editor.selection.transform.commitResize(session);

    const after = getBounds(editor, nodeId);
    expect(editor.nodes.get(nodeId)).toMatchObject({ fontSize: 200 });
    expect(after.width).toBeCloseTo(before.width * 2, 0);
    expect(getCenter(after).x).toBeCloseTo(center.x, 0);
    expect(getCenter(after).y).toBeCloseTo(center.y, 0);
  });

  test("Option scales a multi-selection from the selection center", () => {
    const editor = new Editor();
    const leftId = addShape(editor, { x: 0, y: 0 });
    const rightId = addShape(editor, { x: 400, y: 0 });
    editor.selection.set([leftId, rightId]);
    const before = editor.selection.getBounds([leftId, rightId]);
    const center = getCenter(before);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: before.minX, y: before.minY },
      nodeIds: [leftId, rightId],
      pointerCanvas: { x: before.maxX, y: before.maxY },
    });

    editor.selection.transform.updateResize(session, {
      fromCenter: true,
      pointCanvas: {
        x: center.x + (before.maxX - center.x) * 1.5,
        y: center.y + (before.maxY - center.y) * 1.5,
      },
    });
    void editor.selection.transform.commitResize(session);

    const after = editor.selection.getBounds([leftId, rightId]);
    expect(after.width).toBeCloseTo(before.width * 1.5, 1);
    expect(getCenter(after).x).toBeCloseTo(center.x, 1);
    expect(getCenter(after).y).toBeCloseTo(center.y, 1);
  });

  test("Shift snaps rotation to 15 degree steps", () => {
    const editor = new Editor();
    const nodeId = addShape(editor);
    editor.nodes.update(nodeId, { transform: { rotation: 10 } });
    const session = editor.selection.transform.beginRotate({ nodeId });

    editor.selection.transform.updateRotate(session, {
      deltaRotation: 37,
      snapAngle: true,
    });
    expect(editor.nodes.get(nodeId)?.transform.rotation).toBe(45);

    editor.selection.transform.updateRotate(session, { deltaRotation: 37 });
    expect(editor.nodes.get(nodeId)?.transform.rotation).toBe(47);
  });

  test("Shift locks a drag to whichever screen axis it moves along most", () => {
    const dragBy = (offset, rotation = 0) => {
      const editor = new Editor();
      const nodeId = addShape(editor);
      editor.nodes.update(nodeId, { transform: { rotation } });
      const session = editor.selection.transform.beginDrag({ nodeId });
      editor.selection.transform.updateDrag(session, {
        lockAxis: true,
        offset,
      });
      editor.selection.transform.endDrag(session);
      const { x, y } = editor.nodes.get(nodeId)?.transform ?? {};
      return { x, y };
    };

    expect(dragBy({ x: 100, y: 20 })).toEqual({ x: 100, y: 0 });
    expect(dragBy({ x: -30, y: 100 })).toEqual({ x: 0, y: 100 });
    // Wobbly hand drags near 45 degrees stay on a screen axis, never diagonal.
    expect(dragBy({ x: 100, y: 90 })).toEqual({ x: 100, y: 0 });
    expect(dragBy({ x: 88, y: 95 })).toEqual({ x: 0, y: 95 });
    // The object's own rotation never changes the lock axis.
    expect(dragBy({ x: 40, y: 150 }, 45)).toEqual({ x: 0, y: 150 });
    expect(dragBy({ x: -150, y: -60 }, -30)).toEqual({ x: -150, y: 0 });
  });

  test("a Shift drag keeps its axis until the pointer clearly turns", () => {
    const editor = new Editor();
    const nodeId = addShape(editor);
    const session = editor.selection.transform.beginDrag({ nodeId });
    // Mid-drag moves live in the drag preview until the gesture ends.
    const dragTo = (offset, lockAxis = true) => {
      editor.selection.transform.updateDrag(session, { lockAxis, offset });
      return session.moveSession.previewDelta;
    };

    // Inside the dead zone no axis is chosen yet, so nothing moves.
    expect(dragTo({ x: 2, y: 3 })).toEqual({ x: 0, y: 0 });
    expect(dragTo({ x: 100, y: 10 })).toEqual({ x: 100, y: 0 });
    // Near 45 degrees the chosen axis holds instead of flickering.
    expect(dragTo({ x: 100, y: 120 })).toEqual({ x: 100, y: 0 });
    // A clear turn switches axes.
    expect(dragTo({ x: 100, y: 160 })).toEqual({ x: 0, y: 160 });
    // Releasing Shift and pressing it again picks the axis afresh.
    dragTo({ x: 150, y: 120 }, false);
    expect(dragTo({ x: 150, y: 120 })).toEqual({ x: 150, y: 0 });
    editor.selection.transform.endDrag(session);
  });
});
