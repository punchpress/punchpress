import { expect, test } from "@playwright/test";
import {
  getSelectionSnapshot,
  gotoEditor,
  loadDocumentFixture,
  waitForNodeReady,
} from "./helpers/editor";

test(
  "clicking, shift-clicking, and escape drive selection through the browser",
  { tag: ["@text", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "text-node-select.svg");
    const firstNodeId = "select-first-node";
    const secondNodeId = "select-second-node";

    await waitForNodeReady(page, firstNodeId);
    await waitForNodeReady(page, secondNodeId);

    await page.keyboard.press("Escape");
    await expect
      .poll(async () => (await getSelectionSnapshot(page)).selectedNodeIds)
      .toEqual([]);

    await page.getByRole("button", { name: "Select first" }).first().click();

    await expect
      .poll(async () => (await getSelectionSnapshot(page)).selectedNodeIds)
      .toEqual([firstNodeId]);

    await page.keyboard.down("Shift");
    await page.getByRole("button", { name: "Select second" }).first().click();
    await page.keyboard.up("Shift");

    await expect
      .poll(async () => (await getSelectionSnapshot(page)).selectedNodeIds)
      .toEqual([firstNodeId, secondNodeId]);

    await page.keyboard.press("Escape");

    await expect
      .poll(async () => (await getSelectionSnapshot(page)).selectedNodeIds)
      .toEqual([]);
  }
);
