import { describe, expect, test } from "bun:test";
import { Editor } from "@punchpress/engine";

const IDENTITY = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };
const CLIP_REF = /<g clip-path="url\(#(pp-g\d+)\)"[^>]*>/;

const nodes = [
  {
    background: null,
    height: 50,
    id: "artboard",
    locked: false,
    name: "Artboard",
    parentId: "root",
    transform: { ...IDENTITY, x: 100, y: 200 },
    type: "artboard",
    visible: true,
    width: 80,
  },
  {
    background: null,
    height: 50,
    id: "artboard-2",
    locked: false,
    name: "Artboard 2",
    parentId: "root",
    transform: { ...IDENTITY, x: 300, y: 200 },
    type: "artboard",
    visible: true,
    width: 80,
  },
  {
    height: 400,
    id: "photo",
    name: "photo",
    opacity: 1,
    parentId: "artboard",
    src: "data:image/png;base64,photo",
    transform: { ...IDENTITY, x: 60, y: 150 },
    type: "image",
    visible: true,
    width: 400,
  },
];

describe("artboard export clipping", () => {
  test("whole-document export clips artboard children to the artboard", async () => {
    const editor = new Editor();
    editor.getState().loadNodes(nodes as never);
    const body = await editor.document.export();
    const clipId = body.match(CLIP_REF)?.[1];

    expect(clipId).toBeDefined();
    expect(body).toContain(
      `<clipPath clipPathUnits="userSpaceOnUse" id="${clipId}"><rect height="50" width="80" x="0" y="0"/></clipPath>`
    );
    expect(body.indexOf("base64,photo")).toBeGreaterThan(body.search(CLIP_REF));
  });
});
