import { expect, type Page, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";

const shape = (id: string, fill: string, x: number) => ({
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill-1",
        opacity: 1,
        paint: { color: fill, kind: "solid" as const },
      },
    ],
    strokes: [],
  },
  cornerRadius: 0,
  height: 120,
  id,
  parentId: "root",
  shape: "polygon",
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 220 },
  type: "shape",
  visible: true,
  width: 140,
});

const row = (page: Page, nodeId: string) =>
  page.locator(`[data-layer-row-id="${nodeId}"]`);

const readNode = (page: Page, nodeId: string) =>
  page.evaluate(
    (id) => window.__PUNCHPRESS_EDITOR__?.nodes.get(id) ?? null,
    nodeId
  );

test(
  "layer mask thumbnails, modifiers, clipping, and the Masks section",
  { tag: ["@raster", "@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        shape("base", "#3366ff", 200),
        shape("top", "#ff6633", 260),
      ] as never)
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
        maskThumbnail
          .locator("canvas")
          .evaluate((canvas: HTMLCanvasElement) => {
            const pixel = canvas
              .getContext("2d")
              ?.getImageData(0, 0, 1, 1).data;
            return pixel ? Array.from(pixel) : null;
          })
      )
      .toEqual([0, 0, 0, 255]);
    expect((await readNode(page, "top"))?.mask?.outside).toBe(0);

    await maskThumbnail.click();
    const controls = page.getByRole("dialog", { name: /Layer controls for/ });
    await expect(
      controls.getByRole("button", { name: "Mask", exact: true })
    ).toHaveAttribute("aria-pressed", "true");
    await controls.getByRole("button", { name: "Unlink layer mask" }).click();
    expect((await readNode(page, "top"))?.mask?.linked).toBe(false);
    await controls.getByRole("button", { name: "Content" }).click();
    await expect(maskThumbnail).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("Escape");
    await expect(controls).toBeHidden();
    await row(page, "top")
      .getByRole("button", { name: "Layer controls", exact: true })
      .click();
    await expect(controls).toBeVisible();
    await page.mouse.click(650, 400);
    await expect(controls).toBeHidden();

    await maskThumbnail.click({ modifiers: ["Shift"] });
    await expect(maskThumbnail).toHaveAttribute("data-mask-disabled", "");
    expect((await readNode(page, "top"))?.mask?.enabled).toBe(false);

    await maskThumbnail.click({ modifiers: ["Alt"] });
    await expect(maskThumbnail).toHaveAttribute("data-mask-viewed", "");
    expect(
      await page.evaluate(() =>
        window.__PUNCHPRESS_EDITOR__?.appearance.masks.getView()
      )
    ).toBe("top");

    await page.keyboard.press("ControlOrMeta+Alt+KeyG");
    expect((await readNode(page, "top"))?.clipped).toBe(true);
    await expect(
      row(page, "top").getByTitle("Clipped to Polygon 1")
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
      window.__PUNCHPRESS_EDITOR__?.appearance.masks.addVector("reveal", "top")
    );
    await row(page, "top").locator('[data-layer-thumbnail="content"]').click();
    await expect(maskThumbnail).toHaveAttribute("aria-pressed", "false");
    await page
      .locator("[data-mask-fields]")
      .getByRole("button", { exact: true, name: "Layer mask" })
      .click();
    await expect(maskThumbnail).toHaveAttribute("aria-pressed", "true");
  }
);

const triangle = (id: string, x: number) => ({
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill-1",
        opacity: 1,
        paint: { color: "#c05a53", kind: "solid" as const },
      },
    ],
    strokes: [],
  },
  closed: true,
  fillRule: "nonzero",
  id,
  parentId: "compound",
  segments: [
    [0, 0],
    [80, 0],
    [40, 80],
  ].map(([px, py]) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point: { x: px, y: py },
    pointType: "corner",
  })),
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x, y: 220 },
  type: "path",
  visible: true,
});

test(
  "a compound vector's name returns it from its mask to its content",
  { tag: ["@raster", "@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          id: "compound",
          name: "Compound",
          pathComposition: "compound-fill",
          parentId: "root",
          transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
          type: "vector",
          visible: true,
        },
        triangle("left", 200),
        triangle("right", 240),
      ] as never)
    );
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      editor?.selection.select("compound");
      editor?.appearance.masks.add("reveal");
      editor?.appearance.masks.view("compound");
    });

    const maskThumbnail = row(page, "compound").locator(
      '[data-layer-thumbnail="mask"]'
    );

    await expect(maskThumbnail).toHaveAttribute("aria-pressed", "true");
    await expect(maskThumbnail).toHaveAttribute("data-mask-viewed", "");

    await row(page, "compound")
      .getByRole("button", { exact: true, name: "Compound" })
      .click();

    await expect(maskThumbnail).toHaveAttribute("aria-pressed", "false");
    await expect(maskThumbnail).not.toHaveAttribute("data-mask-viewed");
    expect(
      await page.evaluate(() =>
        window.__PUNCHPRESS_EDITOR__?.appearance.masks.getTarget()
      )
    ).toEqual({ nodeId: "compound", part: "content" });
  }
);
