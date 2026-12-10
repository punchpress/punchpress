import { expect, type Page, test } from "@playwright/test";
import { gotoEditor, loadDocument } from "./helpers/editor";

const shape = (id: string, fill: string, x: number) => ({
  cornerRadius: 0,
  fill,
  height: 120,
  id,
  parentId: "root",
  shape: "polygon",
  stroke: null,
  strokeWidth: 0,
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 220 },
  type: "shape",
  visible: true,
  width: 140,
});

const row = (page: Page, nodeId: string) =>
  page.locator(`[data-layer-row-id="${nodeId}"]`);

const readNode = (page: Page, nodeId: string) =>
  page.evaluate(
    (id) => window.__PUNCHPRESS_EDITOR__?.getNode(id) ?? null,
    nodeId
  );

test("layer mask thumbnails, modifiers, clipping, and the Masks section", async ({
  page,
}) => {
  await gotoEditor(page);
  await loadDocument(
    page,
    JSON.stringify({
      nodes: [shape("base", "#3366ff", 200), shape("top", "#ff6633", 260)],
      version: "1.8",
    })
  );

  await row(page, "top").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Add Layer Mask" }).hover();
  await page.getByRole("menuitem", { exact: true, name: "Hide All" }).click();

  const maskThumbnail = row(page, "top").locator(
    '[data-layer-thumbnail="mask"]'
  );

  await expect(maskThumbnail).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() =>
      maskThumbnail.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
        const pixel = canvas.getContext("2d")?.getImageData(0, 0, 1, 1).data;
        return pixel ? Array.from(pixel) : null;
      })
    )
    .toEqual([0, 0, 0, 255]);
  expect((await readNode(page, "top"))?.mask?.outside).toBe(0);

  await maskThumbnail.click({ modifiers: ["Shift"] });
  await expect(maskThumbnail).toHaveAttribute("data-mask-disabled", "");
  expect((await readNode(page, "top"))?.mask?.enabled).toBe(false);

  await maskThumbnail.click({ modifiers: ["Alt"] });
  await expect(maskThumbnail).toHaveAttribute("data-mask-viewed", "");
  expect(
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.getMaskView())
  ).toBe("top");

  await page.keyboard.press("ControlOrMeta+Alt+KeyG");
  expect((await readNode(page, "top"))?.clipped).toBe(true);
  await expect(
    row(page, "top").locator("[data-layer-clip-arrow]")
  ).toBeVisible();
  await expect(row(page, "base").locator("[data-clip-base]")).toBeVisible();

  const topRow = row(page, "top");
  const box = await topRow.boundingBox();

  if (!box) {
    throw new Error("Expected the top layer row bounds");
  }

  await topRow.click({
    modifiers: ["Alt"],
    position: { x: box.width / 2, y: box.height - 2 },
  });
  expect((await readNode(page, "top"))?.clipped).toBe(false);

  const maskBox = await maskThumbnail.boundingBox();

  if (!maskBox) {
    throw new Error("Expected the mask thumbnail bounds");
  }

  await maskThumbnail.click({
    modifiers: ["Alt"],
    position: { x: maskBox.width / 2, y: maskBox.height - 1 },
  });
  await expect(maskThumbnail).not.toHaveAttribute("data-mask-viewed");
  expect((await readNode(page, "top"))?.clipped).toBe(false);

  const density = page
    .locator("[data-mask-fields]")
    .getByRole("slider", { name: "Mask density" });

  await density.dblclick();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("40");
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await readNode(page, "top"))?.mask?.density)
    .toBeCloseTo(0.4);

  await page.evaluate(() =>
    window.__PUNCHPRESS_EDITOR__?.addVectorMask("reveal", "top")
  );
  await row(page, "top").locator('[data-layer-thumbnail="content"]').click();
  await expect(maskThumbnail).toHaveAttribute("aria-pressed", "false");
  await page
    .locator("[data-mask-fields]")
    .getByRole("button", { exact: true, name: "Layer mask" })
    .click();
  await expect(maskThumbnail).toHaveAttribute("aria-pressed", "true");
});
