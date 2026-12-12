import { expect, test } from "@playwright/test";
import { gotoEditor, pauseForUi } from "./helpers/editor";

// Dragging across text being edited highlights letters as the pointer moves,
// not only once the button is released.
test(
  "drag-selecting edited text highlights before release",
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
    await input.fill("AUNTIE");
    await pauseForUi(page);

    const box = await input.boundingBox();
    if (!box) {
      throw new Error("text input has no box");
    }
    const y = box.y + box.height / 2;

    await page.mouse.move(box.x + 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, y, { steps: 8 });

    const highlight = page.getByTestId("canvas-text-selection");
    await expect(highlight).toBeVisible();
    const midWidth = (await highlight.boundingBox())?.width ?? 0;
    expect(midWidth).toBeGreaterThan(0);

    await page.mouse.move(box.x + box.width - 2, y, { steps: 8 });
    await expect
      .poll(async () => (await highlight.boundingBox())?.width ?? 0)
      .toBeGreaterThan(midWidth);

    await page.mouse.up();
  }
);
