import { expect, type Page, test } from "@playwright/test";
import { clickEmptyCanvas } from "./helpers/canvas";
import {
  getStateSnapshot,
  gotoEditor,
  loadDocumentFixture,
} from "./helpers/editor";

const getFillItem = (page) => {
  return page.getByTestId("appearance-fills-item").first();
};

const getFillColorInput = (page) => {
  return getFillItem(page).getByLabel("Hex color");
};

const getFillOpacityInput = (page) => {
  return getFillItem(page).getByLabel("Color opacity");
};

// The color field's popover trigger wraps its hex input.
const getFillColorButton = (page) => {
  return getFillColorInput(page).locator("xpath=..");
};

const clickColorSwatch = async (locator) => {
  const box = await locator.boundingBox();

  if (!box) {
    throw new Error("Missing color swatch bounds");
  }

  await locator.page().mouse.click(box.x + 14, box.y + box.height / 2);
};

const pickColorFormat = async (page: Page, name: string) => {
  const formats = page.locator("[data-slot=select-popup]");

  await page.locator("[data-slot=color-picker]").getByRole("combobox").hover();
  await page.mouse.down();
  await expect(formats).toBeVisible();
  await page.mouse.up();
  await formats.getByRole("option", { name }).click();
  await expect(formats).toBeHidden();
};

const getSelectedNodeFill = async (page, nodeId) => {
  const state = await getStateSnapshot(page);
  const node = state?.nodes?.find((candidate) => candidate.id === nodeId);

  return node?.fill ?? null;
};

// Alpha lives on the primary fill layer's opacity.
const getSelectedNodeFillAlpha = async (page, nodeId) => {
  const state = await getStateSnapshot(page);
  const node = state?.nodes?.find((candidate) => candidate.id === nodeId);

  return node?.appearance?.fills?.[0]?.opacity ?? null;
};

test(
  "normalizes a typed fill color and applies it to the selected node",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "color-picker-field.svg");
    const nodeId = "color-node";
    await page.getByRole("button", { name: "Color" }).first().click();
    const fillInput = getFillColorInput(page);

    await expect.poll(() => getSelectedNodeFill(page, nodeId)).toBe("#ffffff");

    await fillInput.fill("#11aa22");
    await fillInput.blur();

    await expect(fillInput).toHaveValue("11AA22");
    await expect.poll(() => getSelectedNodeFill(page, nodeId)).toBe("#11aa22");
  }
);

test(
  "commits a typed hex color when the user clicks the canvas",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "color-picker-field.svg");
    const nodeId = "color-node";
    await page.getByRole("button", { name: "Color" }).first().click();
    const fillInput = getFillColorInput(page);

    await fillInput.click();
    await fillInput.pressSequentially("123456");
    await expect.poll(() => getSelectedNodeFill(page, nodeId)).toBe("#ffffff");

    await clickEmptyCanvas(page);

    await expect.poll(() => getSelectedNodeFill(page, nodeId)).toBe("#123456");

    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.history.undo());
    await expect.poll(() => getSelectedNodeFill(page, nodeId)).toBe("#ffffff");
  }
);

test(
  "discards a typed hex color on Escape before clicking the canvas",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "color-picker-field.svg");
    const nodeId = "color-node";
    await page.getByRole("button", { name: "Color" }).first().click();
    const fillInput = getFillColorInput(page);

    await fillInput.click();
    await fillInput.pressSequentially("123456");
    await fillInput.press("Escape");
    await clickEmptyCanvas(page);

    await expect.poll(() => getSelectedNodeFill(page, nodeId)).toBe("#ffffff");
  }
);

test(
  "keeps keyboard-entered hex colors intact until they are committed",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);

    for (const nextHex of ["123456", "FF0000"]) {
      await loadDocumentFixture(page, "color-picker-field.svg");
      const nodeId = "color-node";
      await page.getByRole("button", { name: "Color" }).first().click();
      const fillInput = getFillColorInput(page);

      await fillInput.click();
      await fillInput.pressSequentially(nextHex);

      await expect(fillInput).toHaveValue(nextHex);
      await expect
        .poll(() => getSelectedNodeFill(page, nodeId))
        .toBe("#ffffff");

      await fillInput.blur();

      await expect(fillInput).toHaveValue(nextHex);
      await expect
        .poll(() => getSelectedNodeFill(page, nodeId))
        .toBe(`#${nextHex.toLowerCase()}`);
    }
  }
);

test(
  "reverts an invalid fill draft to the last committed color on blur",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "color-picker-field.svg");
    const nodeId = "color-node";
    await page.getByRole("button", { name: "Color" }).first().click();
    const fillInput = getFillColorInput(page);

    await fillInput.fill("#112233");
    await fillInput.blur();
    await expect(fillInput).toHaveValue("112233");

    await fillInput.fill("not-a-color");
    await fillInput.blur();

    await expect(fillInput).toHaveValue("112233");
    await expect.poll(() => getSelectedNodeFill(page, nodeId)).toBe("#112233");
  }
);

test(
  "updates the selected node when the alpha slider changes",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "color-picker-field.svg");
    const nodeId = "color-node";
    await page.getByRole("button", { name: "Color" }).first().click();
    const fillInput = getFillColorInput(page);
    const fillOpacityInput = getFillOpacityInput(page);

    await fillInput.fill("#FF0000");
    await fillInput.blur();

    await clickColorSwatch(getFillColorButton(page));

    const picker = page.locator("[data-slot='color-picker']").last();
    const alphaSlider = picker
      .getByRole("slider", { name: "Color picker slider" })
      .nth(1);

    await alphaSlider.focus();
    await alphaSlider.press("Home");

    await expect.poll(() => getSelectedNodeFill(page, nodeId)).toBe("#ff0000");
    await expect.poll(() => getSelectedNodeFillAlpha(page, nodeId)).toBe(0);
    await expect(fillInput).toHaveValue("FF0000");
    await expect(fillOpacityInput).toHaveValue("0");
  }
);

test(
  "clicking the alpha slider applies the clicked value instead of resetting to zero",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "color-picker-field.svg");
    const nodeId = "color-node";
    await page.getByRole("button", { name: "Color" }).first().click();
    const fillInput = getFillColorInput(page);

    await fillInput.fill("#FF0000");
    await fillInput.blur();

    await clickColorSwatch(getFillColorButton(page));

    const picker = page.locator("[data-slot='color-picker']").last();
    const alphaSlider = picker
      .getByRole("slider", { name: "Color picker slider" })
      .nth(1);

    const alphaSliderBox = await alphaSlider.boundingBox();
    expect(alphaSliderBox).not.toBeNull();
    if (!alphaSliderBox) {
      return;
    }

    await page.mouse.click(
      alphaSliderBox.x + alphaSliderBox.width * 0.72,
      alphaSliderBox.y + alphaSliderBox.height / 2
    );

    await expect
      .poll(async () => {
        const alpha = await getSelectedNodeFillAlpha(page, nodeId);
        return alpha !== null && alpha > 0.55 && alpha < 0.85;
      })
      .toBe(true);
    await expect(picker).toBeVisible();
  }
);

test(
  "keeps the color picker open while dragging the alpha slider with the mouse",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "color-picker-field.svg");
    const nodeId = "color-node";
    await page.getByRole("button", { name: "Color" }).first().click();
    const fillInput = getFillColorInput(page);

    await fillInput.fill("#FF0000");
    await fillInput.blur();

    await clickColorSwatch(getFillColorButton(page));

    const picker = page.locator("[data-slot='color-picker']").last();
    const alphaSlider = picker
      .getByRole("slider", { name: "Color picker slider" })
      .nth(1);

    await expect(picker).toBeVisible();
    await expect(alphaSlider).toBeVisible();

    const alphaSliderBox = await alphaSlider.boundingBox();
    expect(alphaSliderBox).not.toBeNull();
    if (!alphaSliderBox) {
      return;
    }

    const initialAlpha = await getSelectedNodeFillAlpha(page, nodeId);
    const startPoint = {
      x: alphaSliderBox.x + alphaSliderBox.width / 2,
      y: alphaSliderBox.y + alphaSliderBox.height / 2,
    };
    const endPoint = {
      x: startPoint.x - 80,
      y: startPoint.y,
    };

    await page.mouse.move(startPoint.x, startPoint.y);
    await page.mouse.down();
    await page.mouse.move(endPoint.x, endPoint.y, { steps: 8 });
    await page.mouse.up();

    await expect
      .poll(() => getSelectedNodeFillAlpha(page, nodeId))
      .toBeLessThan(0.3);
    await expect
      .poll(() => getSelectedNodeFillAlpha(page, nodeId))
      .not.toBe(initialAlpha);
    await expect
      .poll(async () => {
        const state = await getStateSnapshot(page);
        return state?.selectedNodeId || null;
      })
      .toBe(nodeId);
    await expect(picker).toBeVisible();
  }
);

test(
  "picking a color format with the mouse keeps the picker open in that format",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "color-picker-field.svg");
    await page.getByRole("button", { name: "Color" }).first().click();
    await clickColorSwatch(getFillColorButton(page));
    const picker = page.locator("[data-slot=color-picker]");
    const format = picker.getByRole("combobox");

    for (const [name, channel] of [
      ["RGB", "Red"],
      ["HSL", "Hue"],
      ["HEX", "Hex"],
    ]) {
      await test.step(`picks ${name}`, async () => {
        await pickColorFormat(page, name);

        await expect(format).toHaveText(name);
        await expect(picker.getByLabel(channel, { exact: true })).toBeVisible();
      });
    }

    await page.mouse.click(500, 500);
    await expect(picker).toHaveCount(0);
  }
);

test(
  "picking a color format keeps the dock's fill popover open",
  { tag: ["@text", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "color-picker-field.svg");
    await page.getByRole("button", { name: "Color" }).first().click();
    await page.getByRole("button", { name: "Fill and stroke" }).click();
    const dockFill = page
      .locator("[data-slot=popover-popup]")
      .getByLabel("Hex color")
      .first();
    await clickColorSwatch(dockFill.locator("xpath=.."));

    await pickColorFormat(page, "RGB");

    await expect(
      page.locator("[data-slot=color-picker]").getByRole("combobox")
    ).toHaveText("RGB");
    await expect(dockFill).toBeVisible();
  }
);
