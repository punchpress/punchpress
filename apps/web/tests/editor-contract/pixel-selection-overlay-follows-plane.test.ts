import { describe, expect, test } from "bun:test";
import { createDefaultArtboardNode, Editor } from "@punchpress/engine";

const frameAt = (id: string, x: number) => ({
  ...createDefaultArtboardNode(),
  height: 100,
  id,
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 0 },
  width: 200,
});

const createScene = () => {
  const editor = new Editor({
    rasterSurface: { resolveSurface: () => null },
  });

  editor.getState().loadNodes([frameAt("a", 0), frameAt("b", 400)]);
  editor.selection.select("a");
  editor.pixelSelection.selectRect({ height: 20, width: 20, x: 10, y: 10 });
  return editor;
};

const translation = (matrix: { e: number; f: number } | undefined) =>
  matrix ? [matrix.e, matrix.f] : null;

describe("Pixel Selection overlays follow the plane", () => {
  test("moving the Frame moves the ants, Quick Mask, and transform handles", () => {
    const editor = createScene();

    editor.pixelSelection.transform.begin();
    editor.nodes.update("a", (node) => ({
      ...node,
      transform: { ...node.transform, x: 50, y: 30 },
    }));

    expect(
      translation(editor.pixelSelection.getOverlay()?.planeToWorld)
    ).toEqual([50, 30]);
    expect(
      editor.pixelSelection.transform
        .getOverlay()
        ?.handles.find(({ handle }) => handle === "nw")?.point
    ).toEqual({ x: 60, y: 40 });

    editor.pixelSelection.transform.cancel();
    editor.pixelSelection.toggleQuickMask();
    expect(
      translation(editor.pixelSelection.quickMask.getOverlay()?.planeToWorld)
    ).toEqual([50, 30]);
  });

  test("activating a layer on another plane hides the ants and transform handles", () => {
    const editor = createScene();

    editor.pixelSelection.transform.begin();
    editor.selection.select("b");

    expect(editor.pixelSelection.getOverlay()).toBeNull();
    expect(editor.pixelSelection.transform.getOverlay()).toBeNull();

    editor.selection.select("a");
    expect(editor.pixelSelection.getOverlay()?.antsPath).toBe(
      "M10 10L30 10L30 30L10 30Z"
    );

    editor.pixelSelection.toggleQuickMask();
    editor.selection.select("b");
    const tint = editor.pixelSelection.quickMask.getOverlay();
    // Plane b has no selection, so its whole Quick Mask tint shows.
    expect([tint?.planeId, tint?.mask]).toEqual(["b", null]);
  });
});
