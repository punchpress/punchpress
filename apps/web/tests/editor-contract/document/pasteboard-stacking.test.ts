import { expect, test } from "bun:test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  Editor,
} from "@punchpress/engine";

const overlap = { x: 300, y: 300 };
const scene = () => {
  const editor = new Editor();
  const frame = createDefaultArtboardNode();
  const layer = createDefaultShapeNode("ellipse");
  const transform = { ...layer.transform, ...overlap };
  editor.getState().loadNodes([
    { ...layer, id: "below", transform },
    { ...frame, id: "frame" },
    { ...layer, id: "inside", parentId: "frame", transform },
    { ...layer, id: "above", transform: { ...transform, x: 5200 } },
  ]);
  expect(editor.selection.getNodeIdAtPoint(overlap)).toBe("inside");
  return editor;
};

test("native reopen keeps a loose layer below the frame that covers it", async () => {
  const editor = scene();
  const reopened = new Editor();
  await reopened.document.design.load(
    await editor.document.design.save("Overlap")
  );
  expect(reopened.nodes.getChildIds("root")).toEqual([
    "below",
    "frame",
    "above",
  ]);
  expect(reopened.selection.getNodeIdAtPoint(overlap)).toBe("inside");
});

test("a folder workspace restores the stack without moving a frame's children", async () => {
  const bundle = await scene().document.buildFolderWorkspaceAsync();
  const reopened = new Editor();
  await reopened.document.loadFolderWorkspace({
    assets: {},
    commentsJson: null,
    folderName: "Overlap",
    fonts: [],
    manifestJson: bundle.manifestJson,
    rootVisualFiles: [],
    svgFilesByName: {
      ...Object.fromEntries(bundle.frameSvgs),
      "pasteboard.svg": bundle.pasteboardSvg!,
    },
  });
  expect(reopened.nodes.getChildIds("root")).toEqual([
    "below",
    "frame",
    "above",
  ]);
  expect(reopened.nodes.getChildIds("frame")).toEqual(["inside"]);
  expect(reopened.selection.getNodeIdAtPoint(overlap)).toBe("inside");
});
