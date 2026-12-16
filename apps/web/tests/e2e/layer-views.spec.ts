import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";

const transform = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };
const group = (id: string, parentId = "root") => ({
  id,
  name: id,
  parentId,
  type: "group",
  transform,
  visible: true,
});
const art = (
  id: string,
  parentId: string,
  color: string,
  shape = "ellipse"
) => ({
  id,
  name: id,
  parentId,
  shape,
  type: "shape",
  width: 140,
  height: 140,
  transform,
  visible: true,
  cornerRadius: 0,
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill-1",
        opacity: 1,
        paint: { color, kind: "solid" },
      },
    ],
    strokes: [],
  },
});
const sample = () =>
  createPunchFileFromNodes([
    { ...art("Sky", "root", "#24254d", "polygon"), locked: true },
    group("Night garden"),
    { ...art("Shadow", "Night garden", "#633e86"), opacity: 0.54 },
    art("Moon", "Night garden", "#ffc486"),
    group("Starlight", "Night garden"),
    art("Sparkle", "Starlight", "#fa897b", "star"),
    {
      ...art("North star", "Starlight", "#ffc154", "star"),
      layerColor: "orange",
    },
    art("Halo", "Starlight", "#976ce2"),
  ] as never);
for (const colorScheme of ["light", "dark"] as const) {
  test(
    `${colorScheme} layer sizes preserve the active layer and change preview area`,
    { tag: ["@layers"] },
    async ({ page }, info) => {
      await page.emulateMedia({ colorScheme });
      await gotoEditor(page);
      await loadDocument(page, sample());
      await page.locator('[data-layer-node-id="North star"]').click();
      const panel = page.locator("[data-layers-panel]");
      for (const [size, px, folderHeight] of [
        ["Compact", 16, 26],
        ["Standard", 28, 34],
        ["Gallery", 40, 36],
      ] as const) {
        await panel.getByRole("button", { name: "Layer view options" }).click();
        await page.getByRole("menuitemradio", { name: size }).click();
        await expect(
          page.getByRole("menuitemradio", { name: size })
        ).toHaveCount(0);
        await page.mouse.move(680, 500);
        const selected = panel.locator('[data-layer-row-id="North star"]');
        await expect(selected).toHaveAttribute("data-selected", "");
        await expect(
          selected.locator('[data-layer-thumbnail="content"]')
        ).toHaveCSS("width", px + "px");
        await expect(
          selected.locator('[data-layer-thumbnail="content"]')
        ).toHaveCSS("height", px * 1.25 + "px");
        await expect(
          panel.locator('[data-layer-row-id="Starlight"]')
        ).toHaveCSS("height", folderHeight + "px");
        await expect(selected.locator("img")).toBeVisible();
        await panel.screenshot({ path: info.outputPath(size + ".png") });
      }
    }
  );
}
test(
  "search reaches collapsed artwork, rename preserves content, and locks exclude descendants",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, sample());
    const panel = page.locator("[data-layers-panel]");
    const options = panel.getByRole("button", { name: "Layer view options" });
    const star = panel.locator('[data-layer-row-id="North star"]');
    await options.click();
    await page.getByRole("menuitem", { name: "Collapse all" }).click();
    await expect(star).toHaveCount(0);
    await panel.getByRole("button", { name: "Search layers" }).click();
    const search = panel.getByRole("searchbox");
    await search.fill("orange");
    await expect(panel.locator("[data-layer-row-id]")).toHaveCount(1);
    await star.getByRole("button", { name: "North star" }).click();
    await search.press("Escape");
    await expect(star).toBeVisible();
    await star.getByRole("button", { name: "North star" }).dblclick();
    const rename = panel.getByRole("textbox", { name: "Rename layer" });
    await rename.fill("Polaris");
    await rename.press("Enter");
    await expect(star.getByRole("button", { name: "Polaris" })).toBeVisible();
    await star.locator('[data-layer-thumbnail="content"]').hover();
    await expect(page.locator('[data-slot="tooltip-popup"] img')).toBeVisible();
    const parent = panel.locator('[data-layer-row-id="Starlight"]');
    await parent.hover();
    await parent
      .getByRole("button", { name: "Lock layer", exact: true })
      .click();
    await expect(star).toHaveAttribute("data-locked", "");
    await parent.getByRole("button", { name: "Unlock layer" }).click();
    await expect(star).not.toHaveAttribute("data-locked", "");
  }
);

test(
  "resize, reveal and preview moving into a group",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, sample());
    const panel = page.locator("[data-layers-panel]");
    const edge = page.getByRole("separator", { name: "Resize layers" });
    await edge.press("ArrowRight");
    await expect(panel).toHaveCSS("width", "284px");
    await edge.dblclick();
    await expect(panel).toHaveCSS("width", "272px");
    const options = panel.getByRole("button", { name: "Layer view options" });
    const moon = panel.locator('[data-layer-row-id="Moon"]');
    await moon.getByRole("button", { name: "Moon" }).click();
    await options.click();
    await page.getByRole("menuitem", { name: "Collapse all" }).click();
    await expect(moon).toHaveCount(0);
    await options.click();
    await page.getByRole("menuitem", { name: "Reveal active layer" }).click();
    await expect(moon).toBeVisible();
    const parent = panel.locator('[data-layer-row-id="Starlight"]');
    await moon.hover();
    const target = await parent.boundingBox();
    if (!target) throw new Error("Group is missing");
    await page.mouse.down();
    await page.mouse.move(
      target.x + target.width / 2,
      target.y + target.height / 2,
      { steps: 14 }
    );
    await expect(parent).toHaveAttribute("data-drop-position", "inside");
    await page.mouse.up();
    await expect(moon).toHaveAttribute("data-layer-depth", "2");
  }
);
