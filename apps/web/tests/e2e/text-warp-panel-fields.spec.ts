import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, pauseForUi } from "./helpers/editor";

const TEST_FONT = {
  family: "Arial",
  fullName: "Arial",
  postscriptName: "ArialMT",
  style: "Regular",
};

const PLAIN_TEXT_DOCUMENT = createPunchFileFromNodes([
  {
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#000000", kind: "solid" },
        },
      ],
      strokes: [],
    },
    font: TEST_FONT,
    fontSize: 120,
    id: "plain-text-node",
    opacity: 1,
    parentId: "root",
    text: "PLAIN",
    tracking: 0,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 380,
      y: 260,
    },
    type: "text",
    visible: true,
    warp: {
      kind: "none",
    },
  },
]);

const loadPlainTextDocument = async (page) => {
  await page.evaluate((contents) => {
    const editor = window.__PUNCHPRESS_EDITOR__;

    if (!editor) {
      return false;
    }

    editor.document.load(contents);
    return true;
  }, PLAIN_TEXT_DOCUMENT);
};

test(
  "uses scrub sliders for all warp panel inputs",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadPlainTextDocument(page);
    await page.locator('.canvas-node[data-node-id="plain-text-node"]').click();
    await pauseForUi(page);

    await page.getByRole("button", { name: "Arch", exact: true }).click();
    await expect(page.getByRole("slider", { name: "Bend" })).toBeVisible();

    await page.getByRole("button", { name: "Wave" }).click();
    await expect(page.getByRole("slider", { name: "Amplitude" })).toBeVisible();
    await expect(page.getByRole("slider", { name: "Cycles" })).toBeVisible();

    await page.getByRole("button", { name: "Circle" }).click();
    await expect(page.getByRole("slider", { name: "Radius" })).toBeVisible();
    await expect(page.getByRole("slider", { name: "Sweep" })).toBeVisible();

    await page.getByRole("button", { name: "Slant" }).click();
    await expect(page.getByRole("slider", { name: "Slant" })).toBeVisible();
  }
);
