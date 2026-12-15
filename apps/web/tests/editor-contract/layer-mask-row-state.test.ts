import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const IDENTITY = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };

const image = (id: string, extra = {}) => ({
  height: 10,
  id,
  name: id,
  opacity: 1,
  parentId: "root",
  src: `data:image/png;base64,${id}`,
  transform: IDENTITY,
  type: "image",
  visible: true,
  width: 10,
  ...extra,
});

const createEditor = (nodes: unknown[]) => {
  const editor = new Editor();
  editor.getState().loadNodes(nodes as never);
  return editor;
};

describe("layer mask row state", () => {
  test("names the clip base and its clipped layers", () => {
    const editor = createEditor([
      image("base"),
      image("a", { clipped: true }),
      image("b", { clipped: true }),
      image("free"),
    ]);
    const roles = ["base", "a", "b", "free"].map(
      (id) => editor.appearance.masks.getLayerState(id)?.clip
    );

    expect(roles).toEqual(["base", "clipped", "clipped", null]);
    expect(editor.appearance.masks.getLayerState("b")?.clipBaseId).toBe("base");
    expect(editor.appearance.masks.getClippingAction(["a", "b"])).toBe(
      "release"
    );
    expect(editor.appearance.masks.getClippingAction(["a", "free"])).toBe(
      "create"
    );
    expect(editor.appearance.masks.getClippingAction(["base"])).toBeNull();
  });

  test("reports mask status and the edit target on the active layer", () => {
    const editor = createEditor([image("photo")]);
    editor.selection.select("photo");
    editor.appearance.masks.add("hide");
    editor.appearance.masks.set({ enabled: false });

    expect(editor.appearance.masks.getLayerState("photo")).toEqual({
      clip: null,
      editPart: "mask",
      mask: "disabled",
      maskLinked: true,
      maskViewed: false,
      vectorMask: null,
      vectorMaskLinked: false,
    });
  });

  test("a Reveal All vector mask thumbnails white, Hide All gray", () => {
    const editor = createEditor([image("photo")]);
    editor.selection.select("photo");
    editor.appearance.masks.addVector("reveal");

    expect(
      editor.document.getLayerThumbnail("photo", "vectorMask")?.svg
    ).toContain('fill="#ffffff"');

    editor.appearance.masks.deleteVector();
    editor.appearance.masks.addVector("hide");

    expect(
      editor.document.getLayerThumbnail("photo", "vectorMask")?.svg
    ).toContain('fill="#808080"');
  });
});
