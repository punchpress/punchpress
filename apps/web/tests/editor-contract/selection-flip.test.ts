import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const addShape = (editor: Editor, point: { x: number; y: number }) => {
  editor.nodes.addShape(point, "polygon");
  return editor.selection.id as string;
};

const getCenter = (editor: Editor, nodeId: string) => {
  const bounds = editor.selection.getBounds([nodeId]);
  // Rounded: a rotated outline's corners carry floating-point noise.
  return {
    x: Math.round(((bounds.minX + bounds.maxX) / 2) * 1000) / 1000,
    y: Math.round(((bounds.minY + bounds.maxY) / 2) * 1000) / 1000,
  };
};

const pressShortcut = (editor: Editor, key: string, code: string) => {
  editor.tools.handleCanvasShortcutKeyDown(
    {
      altKey: false,
      code,
      ctrlKey: false,
      key,
      metaKey: false,
      preventDefault: () => undefined,
      shiftKey: true,
      target: null,
    },
    key.toLowerCase()
  );
};

describe("Selection flip", () => {
  test("flipping horizontally mirrors a shape in place", () => {
    const editor = new Editor();
    const nodeId = addShape(editor, { x: 100, y: 50 });
    editor.nodes.update(nodeId, { transform: { rotation: 30 } });

    editor.selection.transform.flip("horizontal");

    expect(editor.nodes.get(nodeId)?.transform).toMatchObject({
      rotation: -30,
      scaleX: -1,
      scaleY: 1,
    });
    expect(getCenter(editor, nodeId)).toEqual({ x: 100, y: 50 });
  });

  test("flipping vertically twice restores the original", () => {
    const editor = new Editor();
    const nodeId = addShape(editor, { x: 0, y: 0 });
    const before = editor.nodes.get(nodeId)?.transform;

    editor.selection.transform.flip("vertical");
    expect(editor.nodes.get(nodeId)?.transform.scaleY).toBe(-1);

    editor.selection.transform.flip("vertical");
    expect(editor.nodes.get(nodeId)?.transform).toEqual(before);
  });

  test("a multi-selection flips across its shared center", () => {
    const editor = new Editor();
    const leftId = addShape(editor, { x: 0, y: 0 });
    const rightId = addShape(editor, { x: 600, y: 100 });
    editor.selection.set([leftId, rightId]);

    editor.selection.transform.flip("horizontal");

    expect(getCenter(editor, leftId)).toEqual({ x: 600, y: 0 });
    expect(getCenter(editor, rightId)).toEqual({ x: 0, y: 100 });
    expect(editor.nodes.get(leftId)?.transform.scaleX).toBe(-1);
  });

  test("flipping is one undo step", () => {
    const editor = new Editor();
    const leftId = addShape(editor, { x: 0, y: 0 });
    const rightId = addShape(editor, { x: 600, y: 0 });
    editor.selection.set([leftId, rightId]);

    editor.selection.transform.flip("vertical");
    editor.history.undo();

    expect(editor.nodes.get(leftId)?.transform.scaleY).toBe(1);
    expect(editor.nodes.get(rightId)?.transform.scaleY).toBe(1);
  });

  test("artboards are not flippable", () => {
    const editor = new Editor();
    editor.nodes.addArtboard({ x: 0, y: 0 });
    const artboardId = editor.selection.id as string;

    expect(editor.selection.transform.canFlip()).toBe(false);
    editor.selection.transform.flip("horizontal");
    expect(editor.nodes.get(artboardId)?.transform.scaleX).toBe(1);
  });

  test("Shift+H and Shift+V flip the selection", () => {
    const editor = new Editor();
    const nodeId = addShape(editor, { x: 0, y: 0 });

    pressShortcut(editor, "H", "KeyH");
    pressShortcut(editor, "V", "KeyV");

    expect(editor.nodes.get(nodeId)?.transform).toMatchObject({
      scaleX: -1,
      scaleY: -1,
    });
    expect(editor.tools.active).toBe("pointer");
  });

  test("the on-screen east handle still grows a flipped shape to the right", () => {
    const editor = new Editor();
    const nodeId = addShape(editor, { x: 0, y: 0 });
    editor.selection.transform.flip("horizontal");
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: -140, y: 0 },
      handle: "e",
      nodeId,
      pointerCanvas: { x: 140, y: 0 },
    });

    editor.selection.transform.updateResize(session, {
      pointCanvas: { x: 240, y: 0 },
      preview: true,
    });
    void editor.selection.transform.commitResize(session);

    expect(editor.selection.getBounds([nodeId])).toMatchObject({
      maxX: 240,
      minX: -140,
    });
    expect(editor.nodes.get(nodeId)?.transform.scaleX).toBe(-1);
  });

  test("corner-scaling flipped text keeps the on-screen opposite corner fixed", () => {
    const editor = new Editor();
    editor.nodes.addText({ x: 500, y: 500 });
    editor.tools.textEditing.finalize();
    const nodeId = editor.selection.id as string;
    editor.selection.transform.flip("horizontal");
    const before = editor.selection.getBounds([nodeId]);
    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: before.minX, y: before.minY },
      direction: [1, 1],
      nodeId,
      pointerCanvas: { x: before.maxX, y: before.maxY },
    });

    editor.selection.transform.updateResize(session, {
      pointCanvas: {
        x: before.minX + before.width * 2,
        y: before.minY + before.height * 2,
      },
    });
    void editor.selection.transform.commitResize(session);

    const after = editor.selection.getBounds([nodeId]);
    expect(after.minX).toBeCloseTo(before.minX, 0);
    expect(after.minY).toBeCloseTo(before.minY, 0);
    expect(after.width).toBeCloseTo(before.width * 2, 0);
  });
});
