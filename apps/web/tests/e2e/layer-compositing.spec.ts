import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";
import { decodePng, encodePngDataUrl } from "./helpers/png";

test(
  "thumbnail coverage, Multiply and merge down agree on transparent pixels and undo",
  { tag: ["@raster"] },
  async ({ page }) => {
    await gotoEditor(page);
    const transform = { rotation: 0, scaleX: 1, scaleY: 1, x: 325, y: 145 };
    const frame = {
      type: "artboard",
      name: "Frame",
      id: "frame",
      parentId: "root",
      background: null,
      locked: false,
      visible: true,
      width: 60,
      height: 48,
      transform,
    };
    const layers = ["base", "ink"].map((id) => ({
      id,
      type: "image",
      visible: true,
      opacity: 1,
      name: id,
      parentId: "frame",
      width: 32,
      height: 32,
      mimeType: "image/png",
      transform: { ...transform, x: 335, y: 153 },
      src: encodePngDataUrl(32, 32, (x) =>
        id === "base" ? [255, 0, 0, 255] : [0, 0, 255, x < 16 ? 255 : 0]
      ),
    }));
    await loadDocument(
      page,
      createPunchFileFromNodes([frame, ...layers] as never)
    );
    await page.evaluate(() =>
      window.__PUNCHPRESS_EDITOR__?.selection.select("ink")
    );
    await page
      .locator('[data-layer-row-id="ink"] [data-layer-thumbnail="content"]')
      .click({ modifiers: ["ControlOrMeta"] });
    await expect
      .poll(() =>
        page.evaluate(
          () => window.__PUNCHPRESS_EDITOR__?.pixelSelection.getMask()?.rect
        )
      )
      .toEqual({ x: 10, y: 8, width: 16, height: 32 });
    await page.keyboard.press("Shift+Alt+KeyM");
    await expect(page.getByLabel("Blend mode", { exact: true })).toHaveValue(
      "multiply"
    );
    await page.keyboard.press("ControlOrMeta+KeyE");
    const ids = () =>
      page.evaluate(() =>
        window.__PUNCHPRESS_EDITOR__?.nodes.all.map((node) => node.id)
      );
    await expect.poll(ids).toHaveLength(2);
    const result = await page.evaluate(() => {
      const node = window.__PUNCHPRESS_EDITOR__?.nodes.activeLayer;
      return node?.type === "image"
        ? { src: node.src, transform: node.transform }
        : null;
    });
    expect(result?.transform).toMatchObject({ x: 335, y: 153 });
    const { data } = decodePng(
      Buffer.from(result?.src?.split(",")[1] ?? "", "base64")
    );
    expect([...data.subarray(0, 4)]).toEqual([0, 0, 0, 255]);
    expect([...data.subarray(100, 104)]).toEqual([255, 0, 0, 255]);
    await page.keyboard.press("ControlOrMeta+KeyZ");
    await expect.poll(ids).toEqual(["frame", "base", "ink"]);
  }
);
