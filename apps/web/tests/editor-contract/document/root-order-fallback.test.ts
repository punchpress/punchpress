import { expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

const ROOT_ORDER = /punch:root-order="([^"]*)"/;

const openWithRootOrder = async (attribute: string) => {
  const editor = new Editor();
  const layer = createDefaultShapeNode("ellipse");
  editor.getState().loadNodes([
    { ...layer, id: "below" },
    { ...createDefaultArtboardNode(), id: "frame" },
    { ...layer, id: "above" },
  ]);
  const bundle = await editor.document.buildFolderWorkspaceAsync();
  const pasteboard = bundle.pasteboardSvg ?? "";
  expect(pasteboard).toMatch(ROOT_ORDER);

  const reopened = new Editor();
  await reopened.document.loadFolderWorkspace({
    assets: {},
    commentsJson: null,
    folderName: "Stack",
    fonts: [],
    manifestJson: bundle.manifestJson,
    rootVisualFiles: [],
    svgFilesByName: {
      ...Object.fromEntries(bundle.frameSvgs),
      "pasteboard.svg": pasteboard.replace(ROOT_ORDER, attribute),
    },
  });
  return reopened.nodes.getChildIds("root");
};

test("a document without a saved stacking order opens with frames first and loose layers on top", async () => {
  expect(await openWithRootOrder("")).toEqual(["frame", "below", "above"]);
});

test.each([
  ["too few slots", "layer frame"],
  ["too many slots", "layer frame layer layer"],
  ["an unknown slot", "layer frame group"],
  ["the wrong kinds", "layer frame frame"],
])(
  "a saved stacking order with %s is ignored: frames first, loose layers on top",
  async (_, order) => {
    expect(await openWithRootOrder(`punch:root-order="${order}"`)).toEqual([
      "frame",
      "below",
      "above",
    ]);
  }
);
