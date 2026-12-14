import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import { getSnapshotNodes, parsePunchFile } from "@punchpress/punch-schema";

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

const artboard = (id: string) => ({
  background: "#ffffff",
  height: 600,
  id,
  locked: false,
  name: id,
  opacity: 1,
  parentId: "root",
  transform: IDENTITY,
  type: "artboard",
  visible: true,
  width: 800,
});

const createEditor = (nodes: unknown[]) => {
  const editor = new Editor();
  editor.getState().loadNodes(nodes as never);
  return editor;
};

const savedNode = (editor: Editor, nodeId: string) =>
  getSnapshotNodes(parsePunchFile(editor.document.serialize())).find(
    (node) => node.id === nodeId
  ) as any;

const clippedIds = (editor: Editor) =>
  editor.nodes.all.filter((node) => node.clipped).map((node) => node.id);

describe("layer mask commands", () => {
  test("Hide All saves an unpainted mask and targets it for painting", () => {
    const editor = createEditor([image("photo")]);
    editor.selection.select("photo");

    expect(editor.appearance.masks.add("hide")).toBe(true);

    expect(savedNode(editor, "photo").mask).toEqual({
      assetId: null,
      bounds: { height: 0, width: 0, x: 0, y: 0 },
      density: 1,
      enabled: true,
      feather: 0,
      linked: true,
      outside: 0,
      placement: null,
    });
    expect(editor.appearance.masks.getTarget()).toEqual({
      nodeId: "photo",
      part: "mask",
    });
    expect(editor.appearance.masks.add("reveal")).toBe(false);
  });

  test("delete is one undo step and redo removes the mask again", () => {
    const editor = createEditor([image("photo")]);
    editor.selection.select("photo");
    editor.appearance.masks.add("reveal");

    editor.appearance.masks.delete();
    expect(editor.nodes.get("photo").mask).toBeNull();
    expect(editor.appearance.masks.getTarget()).toEqual({
      nodeId: "photo",
      part: "content",
    });

    editor.history.undo();
    expect(editor.nodes.get("photo").mask.outside).toBe(255);

    editor.history.redo();
    expect(editor.nodes.get("photo").mask).toBeNull();
  });

  test("invert turns Reveal All into Hide All", () => {
    const editor = createEditor([image("photo")]);
    editor.selection.select("photo");
    editor.appearance.masks.add("reveal");

    editor.appearance.masks.invert();

    expect(editor.nodes.get("photo").mask.outside).toBe(0);
    editor.history.undo();
    expect(editor.nodes.get("photo").mask.outside).toBe(255);
  });

  test("a selection's coverage becomes the mask's pixels in layer space", () => {
    const editor = createEditor([
      image("photo", { transform: { ...IDENTITY, x: 100, y: 50 } }),
    ]);
    editor.selection.select("photo");

    editor.appearance.masks.add({
      coverage: {
        data: new Uint8ClampedArray([0, 255, 255, 0]),
        height: 1,
        matrix: { a: 1, b: 0, c: 0, d: 1, e: 102, f: 53 },
        width: 4,
      },
    });

    expect(editor.appearance.masks.getPixels("photo")).toEqual({
      bounds: { height: 1, width: 2, x: 3, y: 3 },
      data: new Uint8ClampedArray([255, 255]),
    });
    expect(savedNode(editor, "photo").mask.src).toStartWith(
      "data:image/png;base64,"
    );
  });
});

describe("mask edit target and view", () => {
  test("undo and redo keep the mask targeted and viewed", () => {
    const editor = createEditor([image("photo")]);
    editor.selection.select("photo");
    editor.appearance.masks.add("hide");
    editor.appearance.masks.view("photo");
    editor.appearance.masks.set({ feather: 4 });

    editor.history.undo();

    expect(editor.nodes.get("photo").mask.feather).toBe(0);
    expect(editor.appearance.masks.getTarget()).toEqual({
      nodeId: "photo",
      part: "mask",
    });
    expect(editor.appearance.masks.getView()).toBe("photo");

    editor.history.redo();
    expect(editor.appearance.masks.getTarget()).toEqual({
      nodeId: "photo",
      part: "mask",
    });
    expect(editor.appearance.masks.getView()).toBe("photo");
  });

  test("choosing another layer returns the target to content for good", () => {
    const editor = createEditor([image("photo"), image("logo")]);
    editor.selection.select("photo");
    editor.appearance.masks.add("hide");

    editor.selection.select("logo");
    editor.selection.select("photo");

    expect(editor.appearance.masks.getTarget()).toEqual({
      nodeId: "photo",
      part: "content",
    });
  });

  test("deleting the mask drops the stored target; undo leaves content targeted", () => {
    const editor = createEditor([image("photo")]);
    editor.selection.select("photo");
    editor.appearance.masks.add("hide");
    editor.appearance.masks.view("photo");

    editor.appearance.masks.delete();
    editor.history.undo();

    expect(editor.nodes.get("photo").mask.outside).toBe(0);
    expect(editor.appearance.masks.getTarget()).toEqual({
      nodeId: "photo",
      part: "content",
    });
    expect(editor.appearance.masks.getView()).toBeNull();
  });

  test("editing the content leaves the mask view", () => {
    const editor = createEditor([image("photo")]);
    editor.selection.select("photo");
    editor.appearance.masks.add("hide");
    editor.appearance.masks.view("photo");

    expect(editor.appearance.masks.edit("content")).toBe(true);

    expect(editor.appearance.masks.getView()).toBeNull();
    expect(editor.appearance.masks.getTarget()).toEqual({
      nodeId: "photo",
      part: "content",
    });
  });
});

describe("link", () => {
  test("unlinking captures the layer's matrix; relinking folds it back", () => {
    const editor = createEditor([
      image("photo", {
        transform: { rotation: 90, scaleX: 1, scaleY: 1, x: 20, y: 30 },
      }),
    ]);
    editor.selection.select("photo");
    editor.appearance.masks.add("hide");

    editor.appearance.masks.set({ linked: false });

    const { linked, placement } = editor.nodes.get("photo").mask;

    // 90° about the 10 × 10 box's center (5, 5), then (20, 30).
    expect(linked).toBe(false);
    expect(
      placement.map((value: number) => Math.round(value * 1e6) / 1e6)
    ).toEqual([0, 1, -1, 0, 30, 30]);

    editor.appearance.masks.set({ linked: true });

    expect(editor.nodes.get("photo").mask).toMatchObject({
      linked: true,
      placement: null,
    });
  });

  test("relinking after the layer moved resamples the pixels where they stayed", () => {
    const editor = createEditor([image("photo")]);
    editor.selection.select("photo");
    editor.appearance.masks.add({
      coverage: {
        data: new Uint8ClampedArray([255]),
        height: 1,
        matrix: { a: 1, b: 0, c: 0, d: 1, e: 4, f: 4 },
        width: 1,
      },
    });
    editor.appearance.masks.set({ linked: false });
    editor.nodes.update("photo", (node) => ({
      ...node,
      transform: { ...node.transform, x: 3 },
    }));

    editor.appearance.masks.set({ linked: true });

    expect(editor.appearance.masks.getPixels("photo")?.bounds).toEqual({
      height: 1,
      width: 1,
      x: 1,
      y: 4,
    });
    expect(savedNode(editor, "photo").mask.placement).toBeNull();
  });
});

describe("clipping", () => {
  test("clips to the layer below and releases when every target is clipped", () => {
    const editor = createEditor([image("base"), image("texture")]);

    expect(editor.appearance.masks.toggleClipping(["texture"])).toBe(true);
    expect(clippedIds(editor)).toEqual(["texture"]);

    expect(editor.appearance.masks.toggleClipping(["texture"])).toBe(true);
    expect(clippedIds(editor)).toEqual([]);
  });

  test("the bottom layer of a parent cannot be clipped", () => {
    const editor = createEditor([image("base"), image("texture")]);

    expect(editor.appearance.masks.toggleClipping(["base"])).toBe(false);
    expect(clippedIds(editor)).toEqual([]);
  });

  test("releasing a middle layer releases the clipped layers above it", () => {
    const editor = createEditor([
      image("base"),
      image("a", { clipped: true }),
      image("b", { clipped: true }),
      image("c", { clipped: true }),
    ]);

    editor.appearance.masks.toggleClipping(["b"]);

    expect(clippedIds(editor)).toEqual(["a"]);
  });

  test("deleting the base leaves no clipped layer at the bottom", () => {
    const editor = createEditor([
      image("base"),
      image("texture", { clipped: true }),
    ]);

    editor.nodes.delete("base");

    expect(clippedIds(editor)).toEqual([]);
    editor.history.undo();
    expect(clippedIds(editor)).toEqual(["texture"]);
  });

  test("an artboard is no clip base: the layer above it cannot clip", () => {
    const editor = createEditor([artboard("board"), image("texture")]);

    expect(editor.appearance.masks.getClippingAction(["texture"])).toBeNull();
    expect(editor.appearance.masks.toggleClipping(["texture"])).toBe(false);
    expect(clippedIds(editor)).toEqual([]);
  });

  test("a clipped flag directly above an artboard is dropped on load", () => {
    const editor = createEditor([
      artboard("board"),
      image("texture", { clipped: true }),
    ]);

    expect(clippedIds(editor)).toEqual([]);
  });

  test("deleting a base clips its layers to the next base below", () => {
    const editor = createEditor([
      image("paper"),
      image("base"),
      image("texture", { clipped: true }),
    ]);

    editor.nodes.delete("base");

    expect(clippedIds(editor)).toEqual(["texture"]);
  });

  test("with only an artboard below, deleting the base releases its layers", () => {
    const editor = createEditor([
      artboard("board"),
      image("base"),
      image("texture", { clipped: true }),
    ]);

    editor.nodes.delete("base");

    expect(clippedIds(editor)).toEqual([]);
  });

  test("clipping two layers at once clips both to the base below them", () => {
    const editor = createEditor([image("base"), image("a"), image("b")]);

    expect(editor.appearance.masks.toggleClipping(["a", "b"])).toBe(true);

    expect(clippedIds(editor)).toEqual(["a", "b"]);
  });

  test("a duplicated clipped layer stays in its clip group", () => {
    const editor = createEditor([
      image("base"),
      image("texture", { clipped: true }),
    ]);

    editor.nodes.duplicate("texture");

    expect(clippedIds(editor)).toEqual(["texture", editor.selection.ids[0]]);
  });

  test("a clipped layer pasted with nothing below it pastes unclipped", () => {
    const source = createEditor([
      image("base"),
      image("texture", { clipped: true }),
    ]);
    source.selection.select("texture");
    const target = createEditor([]);

    target.document.clipboard.paste(source.document.clipboard.copy());

    expect(target.nodes.all.map((node) => node.clipped ?? false)).toEqual([
      false,
    ]);
  });
});
