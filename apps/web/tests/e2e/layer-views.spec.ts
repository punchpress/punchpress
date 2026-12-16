import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { dragLayerBelow, gotoEditor, loadDocument } from "./helpers/editor";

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
    await expect(panel.locator('[data-layer-row-id="Halo"]')).toBeVisible();
    await page.mouse.up();
    await expect(moon).toHaveAttribute("data-layer-depth", "2");
  }
);

test(
  "folder shortcuts distinguish outer folders, a branch and the whole tree",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        group("First"),
        group("Inner", "First"),
        art("Moon", "Inner", "#ffcc00"),
        group("Second"),
        group("Other", "Second"),
        art("Star", "Other", "#cc00ff"),
      ] as never)
    );
    const row = (name: string) => page.locator(`[data-layer-row-id="${name}"]`);
    const arrow = (name: string) =>
      row(name).getByRole("button", { name: /^(Expand|Collapse) container$/ });
    await arrow("Inner").click();
    await arrow("First").click({ modifiers: ["ControlOrMeta"] });
    await expect(row("Inner")).toHaveCount(0);
    await expect(row("Other")).toHaveCount(0);
    await arrow("Second").click({ modifiers: ["ControlOrMeta"] });
    await expect(row("Star")).toBeVisible();
    await expect(row("Moon")).toHaveCount(0);
    await arrow("First").click({ modifiers: ["Alt"] });
    await expect(row("Inner")).toHaveCount(0);
    await expect(row("Star")).toBeVisible();
    await arrow("First").click({ modifiers: ["Alt"] });
    await expect(row("Moon")).toBeVisible();
    await arrow("Second").click({ modifiers: ["ControlOrMeta", "Alt"] });
    await arrow("First").click();
    await expect(row("Moon")).toHaveCount(0);
    await expect(row("Other")).toHaveCount(0);
    await arrow("Second").click({ modifiers: ["ControlOrMeta", "Alt"] });
    await expect(row("Moon")).toBeVisible();
    await expect(row("Star")).toBeVisible();
  }
);
test(
  "Option-clicking an eye isolates groups and individual layers, then restores hidden rows",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, sample());
    const row = (name: string) => page.locator(`[data-layer-row-id="${name}"]`);
    const eye = (name: string) =>
      row(name).getByRole("button", { name: /^(Show|Hide) layer$/ });
    const solo = (name: string) => eye(name).click({ modifiers: ["Alt"] });
    await eye("Moon").click();
    await solo("Starlight");
    await expect(row("Sky")).toHaveAttribute("data-muted", "");
    await expect(row("Shadow")).toHaveAttribute("data-muted", "");
    await expect(row("Halo")).not.toHaveAttribute("data-muted", "");
    await solo("North star");
    await expect(row("Halo")).toHaveAttribute("data-muted", "");
    await expect(row("North star")).not.toHaveAttribute("data-muted", "");
    await solo("North star");
    await expect(row("Moon")).toHaveAttribute("data-muted", "");
    for (const id of ["Sky", "Shadow", "Halo"])
      await expect(row(id)).not.toHaveAttribute("data-muted", "");
  }
);

test(
  "range selection, toggles and keyboard traversal follow visible rows",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, sample());
    const label = (name: string) =>
      page.locator(`[data-layer-node-id="${name}"]`);
    const selected = page.locator("[data-layer-row-id][data-selected]");
    await label("Halo").click();
    await label("Sparkle").click({ modifiers: ["Shift"] });
    await expect(selected).toHaveCount(3);
    await label("North star").click({ modifiers: ["ControlOrMeta"] });
    await expect(selected).toHaveCount(2);
    await label("North star").press("ArrowDown");
    await expect(label("Sparkle")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(label("Starlight")).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(label("Halo")).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(label("Halo")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("textbox", { name: "Rename layer" })
    ).toBeFocused();
  }
);
test(
  "drag selected layers as a block and label both",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, sample());
    const halo = page.locator('[data-layer-node-id="Halo"]');
    await halo.click();
    await page
      .locator('[data-layer-node-id="North star"]')
      .click({ modifiers: ["Shift"] });
    await dragLayerBelow(page, "Halo", "Sparkle");
    await expect
      .poll(() =>
        page.evaluate(() =>
          window.__PUNCHPRESS_EDITOR__?.nodes.getChildIds("Starlight")
        )
      )
      .toEqual(["North star", "Halo", "Sparkle"]);
    await page
      .locator('[data-layer-row-id="Halo"] [data-layer-thumbnail="content"]')
      .hover();
    await expect(page.locator('[data-slot="tooltip-positioner"]')).toHaveCSS(
      "pointer-events",
      "none"
    );
    await halo.click({ button: "right" });
    await expect(
      page.getByText("Zoom to selection", { exact: true })
    ).toBeVisible();
    await page.getByText("Color label", { exact: true }).hover();
    await page.getByRole("menuitemradio", { name: "Blue" }).click();
    await expect
      .poll(() =>
        page.evaluate(() =>
          ["Halo", "North star"].map(
            (id) => window.__PUNCHPRESS_EDITOR__?.nodes.get(id)?.layerColor
          )
        )
      )
      .toEqual(["blue", "blue"]);
  }
);
test(
  "drag eyes in one undo step and filter by inherited properties",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, sample());
    const eye = (name: string) => page.locator(`[data-layer-eye="${name}"]`);
    await eye("Halo").hover();
    await page.mouse.down();
    const box = await eye("Sparkle").boundingBox();
    if (!box) throw new Error("Missing eye");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
      steps: 10,
    });
    await page.mouse.up();
    const hidden = () =>
      page.evaluate(
        () =>
          window.__PUNCHPRESS_EDITOR__?.nodes.all.filter((n) => !n.visible)
            .length
      );
    await expect.poll(hidden).toBe(3);
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.history.undo());
    await expect.poll(hidden).toBe(0);
    await page.getByRole("button", { name: "Search layers" }).click();
    await page.getByRole("button", { name: "Layer filters" }).click();
    await page
      .getByRole("menuitemcheckbox", { name: "Locked", exact: true })
      .click();
    await expect(page.locator("[data-layer-row-id]")).toHaveCount(1);
    await expect(eye("Sky")).toBeVisible();
  }
);
