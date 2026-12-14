import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createDefaultArtboardNode, Editor } from "@punchpress/engine";

const NB3_LAYERING = readFileSync(
  new URL(
    "../../../../packages/engine/fixtures/svg-import/nb3-layering.svg",
    import.meta.url
  ),
  "utf8"
);

// The layer tree as a user sees it: names, kinds, order, and what each leaf
// holds.
const getLayerTree = (editor: Editor, parentId: string) =>
  editor.nodes.all
    .filter((node) => node.parentId === parentId)
    .map((node) => {
      if (node.type === "group") {
        return { children: getLayerTree(editor, node.id), name: node.name };
      }

      if (node.type === "text") {
        return { font: node.font, fontSize: node.fontSize, text: node.text };
      }

      return {
        image: node.name,
        size: [node.width, node.height],
        x: node.transform.x,
        y: node.transform.y,
      };
    });

const getAssetPixelSizes = (editor: Editor) =>
  editor.store
    .allRecords()
    .filter((record) => record.typeName === "asset")
    .map((record) => [record.props.w, record.props.h])
    .sort((a, b) => a[0] - b[0]);

describe("svg import: NB3 layering", () => {
  test("lands as editable layers on the artboard under the point, undone in one step", async () => {
    const editor = new Editor();
    const artboard = createDefaultArtboardNode("Print");
    editor.nodes.insert([artboard]);

    const result = await editor.putExternalContent({
      point: { x: 2250, y: 2700 },
      text: NB3_LAYERING,
      type: "svg-text",
    });

    expect(getLayerTree(editor, artboard.id)).toEqual([
      {
        children: [
          { image: "background", size: [1024, 1280], x: 1738, y: 2060 },
          {
            children: [{ image: "mascot", size: [600, 600], x: 1950, y: 2320 }],
            name: "illustration",
          },
          {
            children: [
              {
                font: {
                  family: "Bebas Neue",
                  fullName: "Bebas Neue Bold",
                  postscriptName: "BebasNeue-Bold",
                  style: "Bold",
                },
                fontSize: 96,
                text: "SUMMER CAMP",
              },
              {
                children: [
                  {
                    font: {
                      family: "Inter",
                      fullName: "Inter Regular",
                      postscriptName: "Inter-Regular",
                      style: "Regular",
                    },
                    fontSize: 40,
                    text: "Est. 2026",
                  },
                  {
                    font: {
                      family: "Inter",
                      fullName: "Inter Regular",
                      postscriptName: "Inter-Regular",
                      style: "Regular",
                    },
                    fontSize: 40,
                    text: "Lake Tahoe",
                  },
                ],
                name: "tagline",
              },
            ],
            name: "typography",
          },
        ],
        name: "Imported SVG",
      },
    ]);
    expect(getAssetPixelSizes(editor)).toEqual([
      [6, 6],
      [8, 10],
    ]);
    expect(result?.issues).toEqual([
      {
        count: 1,
        element: "clipPath",
        kind: "unsupported-element",
        path: "svg/g#illustration",
      },
      {
        count: 1,
        element: "filter",
        kind: "unsupported-element",
        path: "svg/g#typography",
      },
      {
        font: {
          family: "Bebas Neue",
          fullName: "Bebas Neue Bold",
          postscriptName: "BebasNeue-Bold",
          style: "Bold",
        },
        kind: "missing-font",
      },
      {
        font: {
          family: "Inter",
          fullName: "Inter Regular",
          postscriptName: "Inter-Regular",
          style: "Regular",
        },
        kind: "missing-font",
      },
    ]);
    expect(editor.selection.ids).toEqual([result?.rootId]);

    editor.history.undo();

    expect(editor.nodes.all.map((node) => node.id)).toEqual([artboard.id]);
    expect(getAssetPixelSizes(editor)).toEqual([]);
  });

  test("redo restores assets at the host store's uploaded src", async () => {
    const editor = new Editor({
      assets: {
        upload: async (asset) => ({ src: `https://assets.test/${asset.id}` }),
      },
    });
    const getAssetSrcs = () =>
      editor.store
        .allRecords()
        .filter((record) => record.typeName === "asset")
        .map((record) => record.props.src.split(":")[0]);

    await editor.putExternalContent({ text: NB3_LAYERING, type: "svg-text" });

    expect(getAssetSrcs()).toEqual(["https", "https"]);

    editor.history.undo();
    editor.history.redo();

    expect(getAssetSrcs()).toEqual(["https", "https"]);
  });
});
