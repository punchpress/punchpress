import { describe, expect, test } from "bun:test";
import { createDefaultImageNode, Editor } from "@punchpress/engine";
import { PUNCH_CLIPBOARD_MIME_TYPE } from "@punchpress/punch-schema";

const ORIGINAL = "data:image/png;base64,b3JpZ2luYWw=";
const PAINTED = "data:image/png;base64,cGFpbnRlZA==";

const getAssetRecords = (editor: Editor) =>
  editor.store.allRecords().filter((record) => record.typeName === "asset");

describe("image asset sharing", () => {
  test("a duplicate shares pixels until one copy is painted", () => {
    const editor = new Editor();
    editor.nodes.insert([
      {
        ...createDefaultImageNode({ height: 10, src: ORIGINAL, width: 10 }),
        id: "image",
      },
    ]);
    editor.selection.select("image");
    editor.nodes.duplicate("image");
    const copyId = editor.selection.id;

    expect(copyId).not.toBe("image");
    expect(editor.nodes.get(copyId)?.assetId).toBe(
      editor.nodes.get("image")?.assetId
    );
    expect(getAssetRecords(editor)).toHaveLength(1);

    editor.nodes.update(copyId, (node) => ({ ...node, src: PAINTED }));

    expect(editor.nodes.get("image")?.src).toBe(ORIGINAL);
    expect(editor.nodes.get(copyId)?.src).toBe(PAINTED);
    expect(editor.nodes.get(copyId)?.assetId).not.toBe(
      editor.nodes.get("image")?.assetId
    );

    editor.history.undo();

    expect(editor.nodes.get(copyId)?.src).toBe(ORIGINAL);
  });

  test("pasting two edited versions of one asset into a new document keeps their distinct pixels", () => {
    const editor = new Editor();
    const original = createDefaultImageNode({ src: ORIGINAL });
    const edited = { ...original, id: "painted", src: PAINTED };
    editor.document.clipboard.paste({
      nodes: [original, edited],
      rootNodeIds: [original.id, edited.id],
      type: PUNCH_CLIPBOARD_MIME_TYPE,
      version: 1,
    });

    const [first, second] = editor.selection.nodes;
    expect([first.src, second.src]).toEqual([ORIGINAL, PAINTED]);
    expect(first.assetId).not.toBe(second.assetId);
  });
});

describe("host asset store", () => {
  test("saving keeps the durable asset src, not the resolved display URL", () => {
    const editor = new Editor({
      assets: {
        resolve: (asset) => `https://cdn.example/signed/${asset.id}`,
        upload: async () => ({ src: "unused" }),
      },
    });
    editor.store.put([
      {
        id: "asset:hosted",
        meta: {},
        props: {
          h: 10,
          mimeType: "image/png",
          name: "Hosted",
          src: "s3://bucket/hosted.png",
          w: 10,
        },
        type: "image",
        typeName: "asset",
      } as any,
    ]);
    editor.nodes.insert([
      {
        ...createDefaultImageNode({ height: 10, src: ORIGINAL, width: 10 }),
        assetId: "asset:hosted",
        id: "hosted-image",
        src: undefined,
      } as any,
    ]);

    const saved = JSON.parse(editor.document.serialize());

    expect(editor.nodes.get("hosted-image")?.src).toBe(
      "https://cdn.example/signed/asset:hosted"
    );
    expect(
      saved.records.find((record) => record.id === "asset:hosted")?.props.src
    ).toBe("s3://bucket/hosted.png");
  });
});
