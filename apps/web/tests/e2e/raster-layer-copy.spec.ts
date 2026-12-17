import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument, resetViewport } from "./helpers/editor";
import { encodePngDataUrl } from "./helpers/png";

test(
  "Duplicate and clipboard paste keep a layer's erased pixels after reopening",
  { tag: ["@raster", "@workspace"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          assetId: "photo-source",
          height: 128,
          id: "photo",
          mimeType: "image/png",
          name: "Photo",
          opacity: 1,
          parentId: "root",
          src: encodePngDataUrl(128, 128, () => [230, 90, 0, 255]),
          transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 400, y: 280 },
          type: "image",
          visible: true,
          width: 128,
        },
      ])
    );
    await resetViewport(page);
    const canvas = (id: string) =>
      page.locator(
        `[data-node-id="${id}"] canvas[data-raster-source-canvas="true"]`
      );
    const alpha = (id: string) =>
      canvas(id).evaluate(
        (node: HTMLCanvasElement) =>
          node.getContext("2d")?.getImageData(64, 64, 1, 1).data[3]
      );

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor.selection.select("photo");
      editor.tools.setBrushSettings({ hardness: 1, size: 24 }, "eraser");
    });
    await page.keyboard.press("e");
    const box = await canvas("photo").boundingBox();
    if (!box) throw new Error("Missing photo");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(() => alpha("photo")).toBe(0);
    await page.keyboard.press("v");

    const ids = await page.evaluate(async () => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const clipboardData = new DataTransfer();
      const dispatch = (type: string) =>
        document.dispatchEvent(
          new ClipboardEvent(type, { clipboardData, cancelable: true })
        );
      dispatch("copy");
      editor.nodes.duplicate("photo");
      const duplicate = editor.selection.id;
      dispatch("paste");
      const pasted = editor.selection.id;
      await editor.document.design.load(
        await editor.document.design.save("Copies")
      );
      return ["photo", duplicate, pasted];
    });

    expect(new Set(ids).size).toBe(3);
    expect(await Promise.all(ids.map(alpha))).toEqual([0, 0, 0]);
  }
);
