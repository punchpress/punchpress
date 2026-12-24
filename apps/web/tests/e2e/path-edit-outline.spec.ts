import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor } from "./helpers/editor";

const corner = (x: number, y: number) => ({
  handleIn: { x: 0, y: 0 },
  handleOut: { x: 0, y: 0 },
  point: { x, y },
  pointType: "corner",
});

const pathNode = (id: string, x: number) => ({
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill",
        opacity: 1,
        paint: { color: "#000000", kind: "solid" },
      },
    ],
    strokes: [],
  },
  closed: true,
  fillRule: "nonzero",
  id,
  parentId: "vector",
  segments: [corner(0, 0), corner(200, 0), corner(200, 120), corner(0, 120)],
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 220 },
  type: "path",
  visible: true,
});

const editPathInCombinedShape = async (page) => {
  await gotoEditor(page);
  const file = createPunchFileFromNodes([
    {
      id: "vector",
      name: "Vector",
      parentId: "root",
      pathComposition: "unite",
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
      type: "vector",
      visible: true,
    },
    pathNode("edited", 320),
    pathNode("sibling", 420),
  ] as never);

  await page.evaluate((contents) => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    editor.document.load(contents);
    editor.selection.select("edited");
    editor.tools.pathEditing.start("edited");
  }, file);
  await expect.poll(() => countOutlinePixels(page)).toBeGreaterThan(0);
};

const countOutlinePixels = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(
      "canvas.canvas-vector-paper"
    );
    const pixels = canvas
      ?.getContext("2d")
      ?.getImageData(0, 0, canvas.width, canvas.height).data;

    return pixels?.filter((value, index) => index % 4 === 3 && value > 0)
      .length;
  });

test(
  "the path outline stays visible after editing a point in a combined shape",
  { tag: ["@vector"] },
  async ({ page }) => {
    await editPathInCombinedShape(page);

    await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const { closed, segments } = editor.nodes.get("edited");
      editor.document.paths.updateEditable("edited", [
        {
          closed,
          segments: segments.map((segment, index) =>
            index === 2 ? { ...segment, point: { x: 230, y: 150 } } : segment
          ),
        },
      ]);
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
    });

    expect(await countOutlinePixels(page)).toBeGreaterThan(0);
  }
);

test(
  "zooming still works after importing an empty SVG during a path edit",
  { tag: ["@vector"] },
  async ({ page }) => {
    await editPathInCombinedShape(page);

    await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      await editor.putExternalContent({
        point: editor.viewport.getCenter(),
        text: '<svg width="40" height="40"/>',
        type: "svg-text",
      });
      editor.viewport.zoomTo(1.5);
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
    });

    expect(await countOutlinePixels(page)).toBeGreaterThan(0);
  }
);
