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

const startInlineText = async (page, text: string) => {
  await gotoEditor(page);
  await page.getByRole("button", { name: "Text (T)" }).click();
  await page
    .getByTestId("canvas-stage")
    .click({ position: { x: 600, y: 360 } });
  const input = page.getByTestId("canvas-text-input");
  await input.fill(text);
  return input;
};

test(
  "deleting a repeated character preserves the next character's adjustments through native Undo and Redo",
  { tag: "@text" },
  async ({ page }) => {
    const input = await startInlineText(page, "AAB");
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("Alt+Shift+ArrowUp");
    await page.keyboard.press("Alt+ArrowLeft");
    const adjustment = { baselineShift: 20, kerning: -20 };
    expect((await getEditedNode(page)).characterStyles).toEqual([
      {},
      adjustment,
    ]);
    await page.keyboard.press("Home");
    await page.keyboard.press("Delete");
    await expect(input).toHaveValue("AB");
    expect((await getEditedNode(page)).characterStyles).toEqual([adjustment]);
    await page.keyboard.press("Delete");
    await expect(input).toHaveValue("B");
    await page.keyboard.press("ControlOrMeta+z");
    const restored = await input.inputValue();
    expect(restored).toContain("AB");
    expect((await getEditedNode(page)).characterStyles?.at(-1)).toEqual(
      adjustment
    );
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect(input).toHaveValue("B");
    expect((await getEditedNode(page)).characterStyles).toBeUndefined();
  }
);

test(
  "a click on the visible caret types at that gap after kerning",
  { tag: "@text" },
  async ({ page }) => {
    const input = await startInlineText(page, "ABiZ");
    for (let index = 0; index < 3; index++)
      await page.keyboard.press("ArrowLeft");
    for (let index = 0; index < 4; index++)
      await page.keyboard.press("Meta+Alt+ArrowRight");
    await page.keyboard.press("ArrowRight");
    expect((await getEditedNode(page)).characterStyles).toEqual([
      { kerning: 400 },
    ]);
    const box = await page.getByTestId("canvas-text-caret").boundingBox();
    if (!box) throw new Error("Missing inline text caret");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.press("X");
    await expect(input).toHaveValue("ABXiZ");
  }
);

test(
  "clicking an accented character keeps kerning outside the accent",
  { tag: "@text" },
  async ({ page }) => {
    const input = await startInlineText(page, "A\u0301V");
    const caret = page.getByTestId("canvas-text-caret");
    await page.keyboard.press("ArrowLeft");
    await pauseForUi(page);
    const end = await caret.boundingBox();
    await page.keyboard.press("ArrowLeft");
    await pauseForUi(page);
    const start = await caret.boundingBox();
    if (!start || !end) throw new Error("Missing text caret");
    await page.mouse.click(
      start.x + 0.75 * (end.x - start.x),
      start.y + start.height / 2
    );
    expect(
      await input.evaluate((el: HTMLInputElement) => el.selectionStart)
    ).toBe(2);
    await page.keyboard.press("Meta+Alt+ArrowRight");
    expect((await getEditedNode(page)).characterStyles).toEqual([
      {},
      { kerning: 100 },
    ]);
  }
);

test(
  "dragging and Shift-clicking between displayed carets select the same kerned letter",
  { tag: "@text" },
  async ({ page }) => {
    const input = await startInlineText(page, "ABiZ");
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowRight");
    for (let index = 0; index < 4; index++)
      await page.keyboard.press("Meta+Alt+ArrowRight");
    const caret = page.getByTestId("canvas-text-caret");
    await pauseForUi(page);
    const start = await caret.boundingBox();
    await page.keyboard.press("ArrowRight");
    await pauseForUi(page);
    const end = await caret.boundingBox();
    if (!start || !end) throw new Error("Missing caret");
    const y = start.y + start.height / 2;
    const range = () =>
      input.evaluate((el: HTMLInputElement) => [
        el.selectionStart,
        el.selectionEnd,
      ]);
    await page.mouse.click(start.x, y);
    await page.keyboard.down("Shift");
    await page.mouse.click(end.x, y);
    await page.keyboard.up("Shift");
    expect.soft(await range()).toEqual([1, 2]);
    await page.mouse.move(end.x, y);
    await page.mouse.down();
    await page.mouse.move(start.x, y, { steps: 6 });
    await page.mouse.up();
    expect(await range()).toEqual([1, 2]);
    await page.keyboard.type("X");
    await expect(input).toHaveValue("AXiZ");
  }
);
