import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";
import { encodePngDataUrl } from "../../../../packages/engine/src/appearance/masks/mask-png";

const IDENTITY = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };

const corner = (x: number, y: number) => ({
  handleIn: { x: 0, y: 0 },
  handleOut: { x: 0, y: 0 },
  point: { x, y },
  pointType: "corner",
});

const squareMask = {
  contours: [
    {
      closed: true,
      segments: [corner(0, 0), corner(10, 0), corner(10, 10), corner(0, 10)],
    },
  ],
  density: 1,
  enabled: true,
  feather: 0,
  fillRule: "nonzero",
  invert: false,
  linked: true,
  placement: null,
};

const unlinkedMask = {
  assetId: null,
  bounds: { height: 2, width: 2, x: 0, y: 0 },
  density: 1,
  enabled: true,
  feather: 0,
  linked: false,
  outside: 0,
  placement: [1, 0, 0, 1, 5, 5],
  src: encodePngDataUrl({
    data: new Uint8ClampedArray(16).fill(255),
    height: 2,
    width: 2,
  }),
};

const image = (id: string, parentId: string, extra = {}) => ({
  baseHeight: 10,
  baseWidth: 10,
  baseX: 0,
  baseY: 0,
  height: 10,
  id,
  mimeType: "image/png",
  name: id,
  opacity: 1,
  parentId,
  src: encodePngDataUrl({
    data: new Uint8ClampedArray(400).fill(255),
    height: 10,
    width: 10,
  }),
  transform: IDENTITY,
  type: "image",
  visible: true,
  width: 10,
  ...extra,
});

const group = (id: string, extra = {}) => ({
  id,
  name: id,
  opacity: 1,
  parentId: "root",
  transform: IDENTITY,
  type: "group",
  visible: true,
  ...extra,
});

const createEditor = (nodes: unknown[]) => {
  const editor = new Editor();
  editor.getState().loadNodes(nodes as never);
  return editor;
};

const paste = (editor: Editor, nodeIds: string[]) => {
  editor.setSelectedNodes(nodeIds);
  editor.pasteClipboardContent(editor.copySelection());
  return editor.selectedNodeIds;
};

const maskPoints = (editor: Editor, nodeId: string) =>
  editor
    .getNode(nodeId)
    .vectorMask.contours[0].segments.map(({ point }) => [point.x, point.y]);

describe("copies keep their masks over their content", () => {
  test("a pasted group's mask and its child's unlinked mask move with it", () => {
    const editor = createEditor([
      group("art", { vectorMask: squareMask }),
      image("photo", "art", { mask: unlinkedMask }),
    ]);

    const [pastedId] = paste(editor, ["art"]);
    const [childId] = editor.getChildNodeIds(pastedId);

    expect(editor.getNode(childId).transform).toMatchObject({ x: 120, y: 120 });
    expect(maskPoints(editor, pastedId)).toEqual([
      [120, 120],
      [130, 120],
      [130, 130],
      [120, 130],
    ]);
    expect(editor.getNode(childId).mask.placement).toEqual([
      1, 0, 0, 1, 125, 125,
    ]);
    expect(maskPoints(editor, "art")[0]).toEqual([0, 0]);
  });

  test("a duplicate's own unlinked mask moves with it, in one undo step", () => {
    const editor = createEditor([
      image("photo", "root", { mask: unlinkedMask }),
    ]);

    editor.duplicate("photo");
    const [copyId] = editor.selectedNodeIds;

    expect(editor.getNode(copyId).mask.placement).toEqual([
      1, 0, 0, 1, 125, 125,
    ]);
    expect(editor.getNode("photo").mask.placement).toEqual([1, 0, 0, 1, 5, 5]);

    editor.history.undo();
    expect(editor.getNode(copyId)).toBeFalsy();
  });
});

describe("pasted clipped layers", () => {
  const clipStack = () =>
    createEditor([
      image("base", "root"),
      image("texture", "root", { clipped: true }),
      image("other", "root"),
    ]);

  test("paste alone as normal layers instead of clipping to the top layer", () => {
    const editor = clipStack();

    const [pastedId] = paste(editor, ["texture"]);

    expect(editor.getNode(pastedId).clipped).toBeFalsy();
    expect(editor.getNode("texture").clipped).toBe(true);
  });

  test("stay clipped when pasted with their base", () => {
    const editor = clipStack();

    const [baseId, textureId] = paste(editor, ["base", "texture"]);

    expect(editor.getNode(baseId).clipped).toBeFalsy();
    expect(editor.getNode(textureId).clipped).toBe(true);
  });

  test("stay clipped when duplicated, landing in the same clip group", () => {
    const editor = clipStack();

    editor.duplicate("texture");
    const [copyId] = editor.selectedNodeIds;

    expect(editor.getNode(copyId).clipped).toBe(true);
    expect(editor.getChildNodeIds("root")).toEqual([
      "base",
      "texture",
      copyId,
      "other",
    ]);
  });
});
