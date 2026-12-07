import { expect, test } from "@playwright/test";
import { gotoEditor, pauseForUi } from "./helpers/editor";

const getEditedNode = (page) => {
  return page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    return editor.getNode(editor.selectedNodeId);
  });
};

const getGlyphOffsets = (page) => {
  return page.evaluate(() => {
    const editor = window.__PUNCHPRESS_EDITOR__;
    return editor
      .getNodeGeometry(editor.selectedNodeId)
      .paths.map((path) => path.layoutMatrix);
  });
};

test("Option+arrows kern and shift glyphs while typing in a text box", async ({
  page,
}) => {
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

  // Select the E and drop it below the baseline.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await pauseForUi(page);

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
});
