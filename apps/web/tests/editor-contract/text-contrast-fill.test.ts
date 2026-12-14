import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const addTextOnArtboard = (background: string) => {
  const editor = new Editor();
  editor.nodes.addArtboard({ x: 0, y: 0 });
  const artboardId = editor.selection.id as string;
  editor.nodes.update(artboardId, { background });
  const bounds = editor.nodes.getRenderFrame(artboardId)?.bounds;

  editor.nodes.addText({
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  });

  return editor.nodes.get(editor.selection.id as string);
};

describe("New text contrast", () => {
  test("text placed on a dark artboard starts white", () => {
    const node = addTextOnArtboard("#101010");

    expect(node?.appearance.fills[0]?.paint.color).toBe("#ffffff");
  });

  test("text placed on a light artboard stays black", () => {
    const node = addTextOnArtboard("#f5e9c0");

    expect(node?.appearance.fills[0]?.paint.color).toBe("#000000");
  });

  test("text placed on a transparent artboard stays black", () => {
    const node = addTextOnArtboard("transparent");

    expect(node?.appearance.fills[0]?.paint.color).toBe("#000000");
  });
});
