import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

describe("Editor artboards", () => {
  test("creates a durable root-level artboard with a fixed frame", () => {
    const editor = new Editor();

    editor.nodes.addArtboard({ x: 100, y: 200 });

    const artboard = editor.selection.node;
    const frame = artboard ? editor.nodes.getRenderFrame(artboard.id) : null;

    expect(artboard?.type).toBe("artboard");
    expect(artboard?.parentId).toBe("root");
    expect(artboard?.name).toBe("Artboard 1");
    expect(frame?.bounds.minX).toBe(100);
    expect(frame?.bounds.minY).toBe(200);
    expect(frame?.bounds.width).toBe(4500);
    expect(frame?.bounds.height).toBe(5400);
  });

  test("selecting content inside an artboard targets the content, not the artboard", () => {
    const editor = new Editor();

    editor.nodes.addArtboard({ x: 0, y: 0 });
    const artboardId = editor.selection.id;
    editor.nodes.addShape({ x: 300, y: 300 }, "polygon");
    const shapeId = editor.selection.id;

    editor.nodes.moveToParent(shapeId, artboardId, null);

    expect(editor.nodes.getSelectionTargetId(shapeId)).toBe(shapeId);
  });

  test("placing text inside an artboard makes the text artboard content and selects it", () => {
    const editor = new Editor();

    editor.nodes.addArtboard({ x: 0, y: 0 });
    const artboardId = editor.selection.id;

    editor.nodes.addText({ x: 300, y: 300 });
    const textNode = editor.selection.node;

    expect(textNode?.type).toBe("text");
    expect(textNode?.parentId).toBe(artboardId);
    expect(editor.selection.id).toBe(textNode?.id);
    expect(editor.tools.textEditing.nodeId).toBe(textNode?.id);
  });

  test("moving an artboard moves its child content with it", () => {
    const editor = new Editor();

    editor.nodes.addArtboard({ x: 0, y: 0 });
    const artboardId = editor.selection.id;
    editor.nodes.addShape({ x: 300, y: 300 }, "polygon");
    const shapeId = editor.selection.id;
    editor.nodes.moveToParent(shapeId, artboardId, null);

    const beforeShape = editor.nodes.get(shapeId);
    editor.selection.select(artboardId);
    const movedNodeIds = editor.selection.transform.moveBy({ x: 50, y: 70 });
    const afterArtboard = editor.nodes.get(artboardId);
    const afterShape = editor.nodes.get(shapeId);

    expect(movedNodeIds).toEqual([artboardId, shapeId]);
    expect(afterArtboard?.transform.x).toBe(50);
    expect(afterArtboard?.transform.y).toBe(70);
    expect(afterShape?.transform.x).toBe((beforeShape?.transform.x || 0) + 50);
    expect(afterShape?.transform.y).toBe((beforeShape?.transform.y || 0) + 70);
    expect(afterShape?.parentId).toBe(artboardId);
  });

  test("a duplicate drag carries locked artwork with its Frame on drop", () => {
    const editor = new Editor();
    editor.nodes.addArtboard({ x: 0, y: 0 });
    const frame = editor.selection.id;
    editor.nodes.addShape({ x: 300, y: 300 }, "polygon");
    const sky = editor.selection.id;
    editor.nodes.moveToParent(sky, frame, null);
    editor.nodes.update(sky, { locked: true });
    const before = editor.nodes.get(sky)?.transform.x;
    expect(editor.selection.transform.beginMove({ nodeId: sky })).toBeNull();
    editor.selection.select(frame);

    const drag = editor.selection.transform.beginDrag({
      duplicate: true,
      nodeId: frame,
    });
    const copy = editor.selection.id;
    expect(copy).not.toBe(frame);
    const [child] = editor.nodes.getChildIds(copy);
    editor.selection.transform.updateDrag(drag, {
      lockAxis: true,
      offset: { x: 5000, y: 100 },
    });
    editor.selection.transform.endDrag(drag);

    expect(editor.nodes.get(child)?.locked).toBe(true);
    expect(editor.nodes.get(child)?.transform.x).toBe(Number(before) + 5000);
    editor.selection.transform.moveBy({ x: 10, y: 0 });
    expect(editor.nodes.get(child)?.transform.x).toBe(Number(before) + 5010);
    expect(editor.nodes.get(sky)?.transform.x).toBe(before);
  });

  test("canvas movement preserves a child Frame membership through Undo and Redo", () => {
    const editor = new Editor();

    editor.nodes.addArtboard({ x: 0, y: 0 });
    const artboardId = editor.selection.id;
    editor.nodes.addShape({ x: 300, y: 300 }, "polygon");
    const shapeId = editor.selection.id;
    editor.nodes.moveToParent(shapeId, artboardId, null);

    const moveSession = editor.selection.transform.beginMove({
      nodeId: shapeId,
    });
    const historyMark = editor.history.mark("move selection");

    if (!(moveSession && historyMark)) {
      throw new Error("Expected a child move session and history mark");
    }

    editor.selection.transform.updateMove(moveSession, {
      delta: { x: 6000, y: 6000 },
    });

    expect(editor.nodes.get(shapeId)?.parentId).toBe(artboardId);

    editor.selection.transform.commitMove(moveSession);
    editor.history.commit(historyMark);

    expect(editor.nodes.get(shapeId)?.parentId).toBe(artboardId);
    expect(editor.selection.id).toBe(shapeId);

    expect(editor.history.undo()).toBe(true);
    expect(editor.nodes.get(shapeId)?.parentId).toBe(artboardId);
    expect(editor.selection.id).toBe(shapeId);

    expect(editor.history.redo()).toBe(true);
    expect(editor.nodes.get(shapeId)?.parentId).toBe(artboardId);
    expect(editor.selection.id).toBe(shapeId);
  });

  test("moving a root node across an artboard preserves its root membership", () => {
    const editor = new Editor();

    editor.nodes.addArtboard({ x: 0, y: 0 });
    editor.nodes.addShape({ x: 6000, y: 6000 }, "polygon");
    const shapeId = editor.selection.id;

    editor.selection.transform.moveBy({ x: -5750, y: -5750 });

    expect(editor.nodes.get(shapeId)?.parentId).toBe("root");
  });

  test("resizing an artboard changes its surface without scaling child content", () => {
    const editor = new Editor();

    editor.nodes.addArtboard({ x: 0, y: 0 });
    const artboardId = editor.selection.id;
    editor.nodes.addShape({ x: 300, y: 300 }, "polygon");
    const shapeId = editor.selection.id;
    editor.nodes.moveToParent(shapeId, artboardId, null);
    editor.selection.select(artboardId);

    const beforeShape = editor.nodes.get(shapeId);
    const resizeSession = editor.selection.transform.beginResize({
      anchorCanvas: { x: 0, y: 0 },
      handle: "se",
      nodeId: artboardId,
    });

    editor.selection.transform.updateResize(resizeSession, {
      pointCanvas: { x: 1200, y: 900 },
    });

    const artboard = editor.nodes.get(artboardId);
    const afterShape = editor.nodes.get(shapeId);

    expect(artboard?.width).toBe(1200);
    expect(artboard?.height).toBe(900);
    expect(afterShape?.transform.x).toBe(beforeShape?.transform.x);
    expect(afterShape?.transform.y).toBe(beforeShape?.transform.y);
  });

  test("does not rotate a mixed selection that includes an artboard", () => {
    const editor = new Editor();

    editor.nodes.addArtboard({ x: 0, y: 0 });
    const artboardId = editor.selection.id;
    editor.nodes.addShape({ x: 6000, y: 0 }, "polygon");
    const shapeId = editor.selection.id;

    editor.selection.set([artboardId, shapeId]);

    const rotatedNodeIds = editor.selection.transform.rotateBy({
      deltaRotation: 15,
    });

    expect(rotatedNodeIds).toEqual([]);
    expect(editor.nodes.get(artboardId)?.transform.rotation).toBe(0);
    expect(editor.nodes.get(shapeId)?.transform.rotation).toBe(0);
  });
});
