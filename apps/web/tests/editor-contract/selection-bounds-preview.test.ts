import { describe, expect, test } from "bun:test";
import { createDefaultShapeNode, Editor } from "@punchpress/engine";

const shape = (id: string, x: number, y: number) => ({
  ...createDefaultShapeNode("polygon"),
  height: 100,
  id,
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y },
  width: 200,
});

const editorWithTwoShapes = () => {
  const editor = new Editor();

  editor.getState().loadNodes([shape("a", 0, 0), shape("b", 300, 0)] as never);
  editor.selection.set(["a", "b"]);
  return editor;
};

const round = (bounds) =>
  bounds && {
    height: Math.round(bounds.height),
    minX: Math.round(bounds.minX),
    minY: Math.round(bounds.minY),
    width: Math.round(bounds.width),
  };

describe("selection bounds during transform previews", () => {
  test("a previewed multi-selection resize scales the bounds from its anchor", () => {
    const editor = editorWithTwoShapes();
    const before = editor.selection.getBounds();

    if (!before) {
      throw new Error("Expected selection bounds");
    }

    const session = editor.selection.transform.beginResize({
      anchorCanvas: { x: before.minX, y: before.minY },
      direction: [1, 1],
      nodeIds: ["a", "b"],
    });
    editor.selection.transform.updateResize(session, {
      preview: true,
      scale: 2,
    });

    expect(round(editor.selection.getPreviewBounds())).toEqual({
      height: Math.round(before.height * 2),
      minX: Math.round(before.minX),
      minY: Math.round(before.minY),
      width: Math.round(before.width * 2),
    });
  });

  test("a rotation in progress updates the bounds", () => {
    const editor = editorWithTwoShapes();
    editor.selection.set(["a"]);
    const before = round(editor.selection.getBounds());
    const session = editor.selection.transform.beginRotate({ nodeId: "a" });

    editor.selection.transform.updateRotate(session, { deltaRotation: 90 });

    expect(round(editor.selection.getPreviewBounds())).toEqual({
      height: before?.width,
      minX: (before?.minX ?? 0) + 50,
      minY: (before?.minY ?? 0) - 50,
      width: before?.height,
    });
  });

  test("an aggregate multi-selection rotation updates preview bounds without interaction broadcasts", () => {
    const editor = editorWithTwoShapes();
    const before = round(editor.selection.getBounds());
    const session = editor.selection.transform.beginRotate({
      nodeIds: ["a", "b"],
    });
    const interactionRevisionBefore =
      editor.selection.preview.getInteractionRevision();

    editor.selection.transform.updateRotate(session, { deltaRotation: 90 });

    expect(editor.selection.preview.getInteractionRevision()).toBe(
      interactionRevisionBefore
    );
    expect(round(editor.selection.getPreviewBounds())).toEqual({
      height: before?.width,
      minX: (before?.minX ?? 0) + 200,
      minY: (before?.minY ?? 0) - 200,
      width: before?.height,
    });

    editor.selection.transform.commitRotate(session);

    expect(editor.selection.preview.drag).toBeNull();
  });

  test("a pure move drag does not broadcast interaction preview revisions", () => {
    const editor = editorWithTwoShapes();
    const session = editor.selection.transform.beginDrag({
      nodeIds: ["a", "b"],
    });
    const interactionRevisionBefore =
      editor.selection.preview.getInteractionRevision();

    editor.selection.transform.updateDrag(session, { delta: { x: 40, y: 20 } });
    editor.selection.transform.updateDrag(session, { delta: { x: 80, y: 40 } });

    expect(editor.selection.preview.getInteractionRevision()).toBe(
      interactionRevisionBefore
    );

    editor.selection.transform.endDrag(session, { cancel: true });

    expect(editor.selection.preview.getInteractionRevision()).toBe(
      interactionRevisionBefore
    );
  });
});
