import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const createImage = ({ id, width, height, center }) => ({
  assetId: `asset-${id}`,
  baseHeight: height,
  baseWidth: width,
  baseX: 0,
  baseY: 0,
  height,
  id,
  mimeType: "image/png",
  name: id,
  opacity: 1,
  parentId: "root",
  pixelHeight: height,
  pixelWidth: width,
  src: "",
  transform: {
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    x: center.x - width / 2,
    y: center.y - height / 2,
  },
  type: "image",
  visible: true,
  width,
});

const createEditorWithArtboard = () => {
  const editor = new Editor();
  editor.nodes.addArtboard({ x: 0, y: 0 });
  const artboard = editor.nodes.all.find((node) => node.type === "artboard");
  return { artboard, editor };
};

describe("Image drop artboard placement", () => {
  test("an image dropped on an artboard becomes its child and snaps inside", () => {
    const { artboard, editor } = createEditorWithArtboard();
    const at = { x: 3000, y: 3200 };

    editor.nodes.insert(
      [createImage({ center: at, height: 5400, id: "img", width: 4500 })],
      { at }
    );

    expect(editor.nodes.get("img")).toMatchObject({
      height: 5400,
      parentId: artboard.id,
      transform: { x: 0, y: 0 },
      width: 4500,
    });
  });

  test("an image larger than the artboard fits and centers inside it", () => {
    const { artboard, editor } = createEditorWithArtboard();
    const at = { x: 1000, y: 1000 };

    editor.nodes.insert(
      [createImage({ center: at, height: 5400, id: "img", width: 9000 })],
      { at }
    );

    expect(editor.nodes.get("img")).toMatchObject({
      height: 2700,
      parentId: artboard.id,
      transform: { x: 0, y: 1350 },
      width: 4500,
    });
  });

  test("a small image stays at the drop point", () => {
    const { artboard, editor } = createEditorWithArtboard();
    const at = { x: 2000, y: 2000 };

    editor.nodes.insert(
      [createImage({ center: at, height: 400, id: "img", width: 400 })],
      { at }
    );

    expect(editor.nodes.get("img")).toMatchObject({
      parentId: artboard.id,
      transform: { x: 1800, y: 1800 },
      width: 400,
    });
  });

  test("an image dropped outside every artboard stays at the root", () => {
    const { editor } = createEditorWithArtboard();
    const at = { x: 9000, y: 9000 };

    editor.nodes.insert(
      [createImage({ center: at, height: 400, id: "img", width: 400 })],
      { at }
    );

    expect(editor.nodes.get("img")).toMatchObject({
      parentId: "root",
      transform: { x: 8800, y: 8800 },
    });
  });
});
