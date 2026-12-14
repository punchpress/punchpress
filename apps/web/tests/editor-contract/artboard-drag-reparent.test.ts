import { describe, expect, test } from "bun:test";
import { createSolidAppearance, Editor } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";

// The default artboard is 4500×5400 at the given point.
const setup = ({ inArtboard }: { inArtboard: boolean }) => {
  const editor = new Editor();

  editor.nodes.addArtboard({ x: 0, y: 0 });
  const artboardId = editor.selection.id;
  editor.nodes.addShape(
    inArtboard ? { x: 300, y: 300 } : { x: 6000, y: 300 },
    "polygon"
  );
  const shapeId = editor.selection.id;

  if (inArtboard) {
    editor.nodes.moveToParent(shapeId, artboardId, null);
  }

  return { artboardId, editor, shapeId };
};

const drag = (
  editor: Editor,
  nodeId: string,
  delta: { x: number; y: number }
) => {
  const session = editor.selection.transform.beginDrag({ nodeIds: [nodeId] });
  editor.selection.transform.updateDrag(session, { delta });
  editor.selection.transform.endDrag(session);
};

describe("dragging across an artboard edge", () => {
  test("a layer dragged fully outside its artboard moves onto the canvas", () => {
    const { artboardId, editor, shapeId } = setup({ inArtboard: true });

    drag(editor, shapeId, { x: 6000, y: 0 });

    expect(editor.nodes.get(shapeId)?.parentId).toBe("root");
    expect(editor.selection.id).toBe(shapeId);

    // It lands just above the artboard it left, so it stays on top visually.
    const ids = editor.nodes.all.map((node) => node.id);
    expect(ids.indexOf(shapeId)).toBeGreaterThan(ids.indexOf(artboardId));

    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(shapeId)?.parentId).toBe(artboardId);
  });

  test("a layer dragged partly outside its artboard stays in it", () => {
    const { artboardId, editor, shapeId } = setup({ inArtboard: true });
    const bounds = editor.nodes.getRenderFrame(shapeId)?.bounds;

    if (!bounds) {
      throw new Error("Expected shape bounds");
    }

    // Straddle the right edge.
    drag(editor, shapeId, { x: 4500 - bounds.minX - bounds.width / 2, y: 0 });

    expect(editor.nodes.get(shapeId)?.parentId).toBe(artboardId);
  });

  test("a canvas layer dragged fully inside an artboard joins it", () => {
    const { artboardId, editor, shapeId } = setup({ inArtboard: false });

    drag(editor, shapeId, { x: -5000, y: 0 });

    expect(editor.nodes.get(shapeId)?.parentId).toBe(artboardId);

    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(shapeId)?.parentId).toBe("root");
  });

  test("a canvas layer dragged partly onto an artboard stays on the canvas", () => {
    const { editor, shapeId } = setup({ inArtboard: false });
    const bounds = editor.nodes.getRenderFrame(shapeId)?.bounds;

    if (!bounds) {
      throw new Error("Expected shape bounds");
    }

    drag(editor, shapeId, { x: 4500 - bounds.minX - bounds.width / 2, y: 0 });

    expect(editor.nodes.get(shapeId)?.parentId).toBe("root");
  });

  test("layers dragged out together keep their stacking order", () => {
    const { artboardId, editor, shapeId } = setup({ inArtboard: true });
    editor.nodes.addShape({ x: 600, y: 300 }, "polygon");
    const upperId = editor.selection.id;
    editor.nodes.moveToParent(upperId, artboardId, null);

    const session = editor.selection.transform.beginDrag({
      nodeIds: [upperId, shapeId],
    });
    editor.selection.transform.updateDrag(session, {
      delta: { x: 6000, y: 0 },
    });
    editor.selection.transform.endDrag(session);

    const ids = editor.nodes.all.map((node) => node.id);
    expect(editor.nodes.get(upperId)?.parentId).toBe("root");
    expect(ids.indexOf(upperId)).toBeGreaterThan(ids.indexOf(shapeId));
  });

  // A 1000×40 bar turned upright: its unrotated box reaches 480 to each side
  // of its center, but the bar itself is only 40 wide.
  const loadRotatedBar = (parentId: string, centerX: number) => {
    const editor = new Editor();
    editor.document.load(
      createPunchFileFromNodes([
        {
          background: "#ffffff",
          height: 2000,
          id: "artboard",
          locked: false,
          name: "Artboard",
          opacity: 1,
          parentId: "root",
          transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
          type: "artboard",
          visible: true,
          width: 2000,
        },
        {
          appearance: createSolidAppearance({ fill: "#000000" }),
          cornerRadius: 0,
          height: 40,
          id: "bar",
          opacity: 1,
          parentId,
          shape: "polygon",
          transform: {
            rotation: 90,
            scaleX: 1,
            scaleY: 1,
            x: centerX,
            y: 1000,
          },
          type: "shape",
          visible: true,
          width: 1000,
        },
      ])
    );
    return editor;
  };

  test("a rotated layer leaves its artboard once its rotated outline is out", () => {
    const editor = loadRotatedBar("artboard", 1000);
    const left = editor.nodes.getWorldBounds("bar")?.minX ?? 0;

    // Just past the edge by the rotated outline, though the unrotated box
    // would still reach far into the artboard.
    drag(editor, "bar", { x: 2000 - left + 5, y: 0 });

    expect(editor.nodes.get("bar")?.parentId).toBe("root");
  });

  test("a rotated canvas layer joins an artboard once its rotated outline is in", () => {
    const editor = loadRotatedBar("root", 3000);
    const right = editor.nodes.getWorldBounds("bar")?.maxX ?? 0;

    drag(editor, "bar", { x: 2000 - right - 5, y: 0 });

    expect(editor.nodes.get("bar")?.parentId).toBe("artboard");
  });
});
