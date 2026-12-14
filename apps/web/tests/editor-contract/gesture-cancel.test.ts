import { describe, expect, test } from "bun:test";
import {
  createSolidAppearance,
  Editor,
  getNodeWorldPoint,
} from "@punchpress/engine";

const makeShape = () => {
  const editor = new Editor();
  editor.nodes.addShape({ x: 400, y: 300 }, "polygon");
  const nodeId = editor.selection.id;
  if (!nodeId) {
    throw new Error("Expected a selected shape");
  }
  editor.history.reset();
  return { editor, nodeId };
};

describe("canceled gestures", () => {
  test("resize restores live geometry and consumes no undo step", () => {
    const { editor, nodeId } = makeShape();
    const before = editor.nodes.get(nodeId);
    const bounds = editor.nodes.getTransformBounds(nodeId);
    if (!bounds) {
      throw new Error("Expected shape bounds");
    }
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: bounds.minX, y: bounds.minY },
      direction: [1, 1],
      nodeId,
    });
    const mark = editor.history.mark("resize selection");
    editor.selection.transform.updateResize(session, { scale: 1.5 });
    expect(editor.nodes.get(nodeId)).not.toEqual(before);

    editor.history.cancelGesture(mark);

    expect(editor.nodes.get(nodeId)).toEqual(before);
    expect(editor.selection.preview.drag).toBeNull();
    expect(editor.history.canUndo).toBe(false);
  });

  test("rotation restores live geometry and consumes no undo step", () => {
    const { editor, nodeId } = makeShape();
    const before = editor.nodes.get(nodeId);
    const session = editor.selection.transform.beginRotate({ nodeId });
    const mark = editor.history.mark("rotate selection");
    editor.selection.transform.updateRotate(session, { deltaRotation: 30 });
    expect(editor.nodes.get(nodeId)).not.toEqual(before);

    editor.history.cancelGesture(mark);

    expect(editor.nodes.get(nodeId)).toEqual(before);
    expect(editor.selection.preview.drag).toBeNull();
    expect(editor.history.canUndo).toBe(false);
  });

  test("duplicate move removes the duplicate on cancellation", () => {
    const { editor } = makeShape();
    const beforeIds = editor.getDebugDump().nodes.map((node) => node.id);
    const beforeSelection = editor.selection.ids;
    const session = editor.selection.transform.beginDrag({ duplicate: true });
    editor.selection.transform.updateDrag(session, { delta: { x: 50, y: 25 } });
    expect(editor.getDebugDump().nodes).toHaveLength(2);

    editor.selection.transform.endDrag(session, { cancel: true });

    expect(editor.getDebugDump().nodes.map((node) => node.id)).toEqual(
      beforeIds
    );
    expect(editor.selection.ids).toEqual(beforeSelection);
    expect(editor.selection.preview.drag).toBeNull();
    expect(editor.history.canUndo).toBe(false);
  });

  test("text guide edit restores the starting warp without an undo step", () => {
    const editor = new Editor();
    const node = {
      appearance: createSolidAppearance({ fill: "#000000" }),
      font: {
        family: "Arial",
        fullName: "Arial",
        postscriptName: "ArialMT",
        style: "Regular",
      },
      fontSize: 120,
      id: "wave-node",
      parentId: "root",
      text: "FLAG",
      tracking: 0,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 500, y: 600 },
      type: "text",
      visible: true,
      warp: { amplitude: 180, cycles: 2, kind: "wave" },
    } as const;
    editor.getState().loadNodes([node]);
    editor.history.reset();
    const before = editor.nodes.get(node.id);
    const geometry = editor.nodes.getGeometry(node.id);
    const handle = geometry?.guide?.handles.find(
      (item) => item.role === "amplitude"
    );
    if (!(geometry?.bbox && handle)) {
      throw new Error("Expected a wave amplitude handle");
    }
    const start = getNodeWorldPoint(node, geometry.bbox, handle.point);
    const session = editor.selection.transform.beginTextPathEdit({
      mode: "amplitude",
      nodeId: node.id,
      pointerCanvas: start,
    });
    const mark = editor.history.mark("adjust text warp");
    editor.selection.transform.updateTextPathEdit(session, {
      pointerCanvas: { x: start.x, y: start.y - 80 },
    });
    expect(editor.nodes.get(node.id)).not.toEqual(before);

    editor.history.cancelGesture(mark);

    expect(editor.nodes.get(node.id)).toEqual(before);
    expect(editor.history.canUndo).toBe(false);
  });
});
