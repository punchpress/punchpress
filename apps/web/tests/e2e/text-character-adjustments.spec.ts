import { expect, test } from "@playwright/test";
import { gotoEditor, pauseForUi } from "./helpers/editor";

const getEditedNode = (page) => {
  return page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    return editor.nodes.get(editor.selection.id);
  });
};

const getPx = async (locator, property) => {
  return Number.parseFloat(
    await locator.evaluate(
      (element, name) => window.getComputedStyle(element)[name],
      property
    )
  );
};

const getGlyphOffsets = (page) => {
  return page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    return editor.nodes
      .getGeometry(editor.selection.id)
      .paths.map((path) => path.layoutMatrix);
  });
};

test(
  "Option+arrows kern and shift glyphs while typing in a text box",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page.getByRole("button", { name: "Text (T)" }).click();
    await pauseForUi(page);
    await page
      .getByTestId("canvas-stage")
      .click({ position: { x: 400, y: 300 } });
    await pauseForUi(page);
    const input = page.getByTestId("canvas-text-input");
    await input.fill("WAVE");
    await pauseForUi(page);
    const before = await getGlyphOffsets(page);

    // Caret between W and A: tighten that pair.
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Alt+ArrowLeft");
    await page.keyboard.press("Alt+ArrowLeft");
    await pauseForUi(page);

    // The caret sits in the tightened W|A gap, not where the old gap was.
    const stops = await page.evaluate(
      () => window.__PUNCHPRESS_EDITOR__.tools.textEditing.caretStops
    );
    expect(
      await getPx(page.getByTestId("canvas-text-caret"), "left")
    ).toBeCloseTo(stops[1], 2);

    // Select the E and drop it below the baseline.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("Alt+Shift+ArrowDown");
    await pauseForUi(page);

    // The highlight covers exactly the selected glyph's slot.
    const highlight = page.getByTestId("canvas-text-selection");
    expect(await getPx(highlight, "left")).toBeCloseTo(stops[3], 1);
    expect(await getPx(highlight, "width")).toBeCloseTo(stops[4] - stops[3], 1);

    expect(await input.inputValue()).toBe("WAVE");
    expect((await getEditedNode(page)).characterStyles).toEqual([
      { kerning: -40 },
      {},
      {},
      { baselineShift: -20 },
    ]);

    const after = await getGlyphOffsets(page);
    const fontSize = (await getEditedNode(page)).fontSize;
    expect(after[1].e - after[0].e).toBeCloseTo(
      before[1].e - before[0].e - fontSize * 0.04,
      1
    );
    expect(after[3].f).toBeCloseTo(fontSize * 0.02, 1);

    // Leaving edit mode keeps the adjustments.
    await page.keyboard.press("Enter");
    await pauseForUi(page);
    expect((await getEditedNode(page)).characterStyles).toHaveLength(4);
  }
);

test(
  "the Character panel fields edit selected glyphs without leaving edit mode",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page.getByRole("button", { name: "Text (T)" }).click();
    await pauseForUi(page);
    await page
      .getByTestId("canvas-stage")
      .click({ position: { x: 400, y: 300 } });
    await pauseForUi(page);
    const input = page.getByTestId("canvas-text-input");
    await input.fill("WAVE");
    await page.keyboard.press("Shift+ArrowLeft");
    await pauseForUi(page);

    const baseline = page.getByRole("slider", { name: "Baseline shift" });
    const kerning = page.getByRole("slider", { name: "Kerning" });
    await expect(kerning).toHaveAttribute("aria-disabled", "true");

    const box = await baseline.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, {
      steps: 5,
    });
    await page.mouse.up();
    await pauseForUi(page);

    const state = await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      return {
        editing: Boolean(editor.tools.textEditing.nodeId),
        styles: editor.tools.textEditing.node?.characterStyles,
      };
    });
    expect(state.editing).toBe(true);
    expect(state.styles).toHaveLength(4);
    expect(state.styles[3].baselineShift).toBeGreaterThan(0);
    expect(state.styles.slice(0, 3)).toEqual([{}, {}, {}]);
  }
);
