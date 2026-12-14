import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";

const FRONT_PRINT_ROW = /Front print/;

const ARTBOARD = {
  background: "#ffffff",
  height: 600,
  id: "doc-artboard",
  locked: false,
  name: "Front print",
  parentId: "root",
  transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
  type: "artboard",
  visible: true,
  width: 800,
};

// With nothing selected the right column shows the document's own cards; a
// selection swaps them for the selection's cards.
test(
  "document cards fill the inspector when nothing is selected",
  { tag: ["@workspace", "@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, createPunchFileFromNodes([ARTBOARD] as never));
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.selection.set([]));

    const documentCards = page.locator("[data-document-properties]");
    await expect(documentCards).toBeVisible();

    await documentCards.getByRole("button", { name: "Artboards" }).click();
    await page.getByRole("menuitem", { name: FRONT_PRINT_ROW }).click();
    await expect(documentCards).toHaveCount(0);
    await expect(page.locator("[data-properties-panel]")).toBeVisible();
    expect(
      await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.selection.ids)
    ).toEqual(["doc-artboard"]);

    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.selection.set([]));
    const snap = page
      .locator("[data-document-properties]")
      .getByRole("button", { name: "Snap to objects" });
    const wasOn = await page.evaluate(
      () => window.__PUNCHPRESS_EDITOR__?.selection.snappingEnabled
    );
    await snap.click();
    expect(
      await page.evaluate(
        () => window.__PUNCHPRESS_EDITOR__?.selection.snappingEnabled
      )
    ).toBe(!wasOn);
  }
);
