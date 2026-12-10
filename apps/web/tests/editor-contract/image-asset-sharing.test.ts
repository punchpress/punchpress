import { describe, expect, test } from "bun:test";
import { createDefaultImageNode, Editor } from "@punchpress/engine";

const ORIGINAL = "data:image/png;base64,b3JpZ2luYWw=";
const PAINTED = "data:image/png;base64,cGFpbnRlZA==";

const getAssetRecords = (editor: Editor) =>
  editor.store.allRecords().filter((record) => record.typeName === "asset");

describe("image asset sharing", () => {
  test("a duplicate shares pixels until one copy is painted", () => {
    const editor = new Editor();
    editor.insertNodes([
      {
        ...createDefaultImageNode({ height: 10, src: ORIGINAL, width: 10 }),
        id: "image",
      },
    ]);
    editor.select("image");
    editor.duplicate("image");
    const copyId = editor.selectedNodeId;

    expect(copyId).not.toBe("image");
    expect(editor.getNode(copyId)?.assetId).toBe(
      editor.getNode("image")?.assetId
    );
    expect(getAssetRecords(editor)).toHaveLength(1);

    editor.updateNode(copyId, (node) => ({ ...node, src: PAINTED }));

    expect(editor.getNode("image")?.src).toBe(ORIGINAL);
    expect(editor.getNode(copyId)?.src).toBe(PAINTED);
    expect(editor.getNode(copyId)?.assetId).not.toBe(
      editor.getNode("image")?.assetId
    );

    editor.undo();

    expect(editor.getNode(copyId)?.src).toBe(ORIGINAL);
  });
});
