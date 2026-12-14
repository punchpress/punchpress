import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const createImage = (width: number, height: number) => ({
  assetId: "asset-img",
  baseHeight: height,
  baseWidth: width,
  baseX: 0,
  baseY: 0,
  height,
  id: "img",
  mimeType: "image/png",
  name: "proud-aunt.png",
  opacity: 1,
  parentId: "root",
  pixelHeight: height,
  pixelWidth: width,
  src: "data:image/png;base64,iVBORw0KGgo=",
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 900, y: -40 },
  type: "image",
  visible: true,
  width,
});

describe("Opening an image as a document", () => {
  test("wraps the image in a transparent artboard of the same size", () => {
    const editor = new Editor();

    editor.document.openImage(createImage(4500, 5400), { name: "proud-aunt" });

    const artboard = editor.nodes.all.find((node) => node.type === "artboard");

    expect(artboard).toMatchObject({
      background: null,
      height: 5400,
      name: "proud-aunt",
      transform: { x: 0, y: 0 },
      width: 4500,
    });
    expect(editor.nodes.get("img")).toMatchObject({
      height: 5400,
      parentId: artboard?.id,
      transform: { x: 0, y: 0 },
      width: 4500,
    });
  });

  test("starts with nothing to undo", () => {
    const editor = new Editor();

    editor.document.openImage(createImage(800, 600), { name: "photo" });

    expect(editor.history.canUndo).toBe(false);
  });
});
