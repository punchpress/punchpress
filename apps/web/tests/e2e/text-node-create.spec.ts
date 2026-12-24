import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  getStateSnapshot,
  gotoEditor,
  loadDocument,
  pauseForUi,
  setViewport,
} from "./helpers/editor";

const helloWorldLayerName = /Hello world/;

test(
  "creates and commits a text layer",
  { tag: ["@text", "@smoke"] },
  async ({ page }) => {
    await gotoEditor(page);

    await expect(page.getByText("No layers yet.")).toBeVisible();

    await page.getByRole("button", { name: "Text (T)" }).click();
    await pauseForUi(page);

    await page.getByTestId("canvas-stage").click({
      position: { x: 400, y: 300 },
    });
    await pauseForUi(page);

    await expect
      .poll(async () => (await getStateSnapshot(page)).activeTool)
      .toBe("pointer");
    await expect
      .poll(async () => (await getStateSnapshot(page)).editingNodeId)
      .not.toBeNull();
    await expect
      .poll(() => {
        return page
          .locator(".canvas-surface")
          .evaluate((element) => window.getComputedStyle(element).cursor);
      })
      .not.toBe("crosshair");

    const textInput = page.getByTestId("canvas-text-input");
    await textInput.fill("Hello world");
    await pauseForUi(page);
    await textInput.press("Enter");
    await pauseForUi(page);

    await expect(
      page.getByRole("button", { name: helloWorldLayerName })
    ).toBeVisible();
    await expect(page.locator("[data-node-id]")).toHaveCount(1);
  }
);

const createArchedText = (
  id: string,
  { rotation, x, y }: { rotation: number; x: number; y: number }
) => ({
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill",
        opacity: 1,
        paint: { color: "#000000", kind: "solid" },
      },
    ],
    strokes: [],
  },
  font: {
    family: "Arial",
    fullName: "Arial",
    postscriptName: "ArialMT",
    style: "Regular",
  },
  fontSize: 400,
  id,
  parentId: "arched-group",
  text: "YOUR TEXT",
  tracking: 10,
  transform: { rotation, scaleX: 1, scaleY: 1, x, y },
  type: "text",
  visible: true,
  warp: { bend: 0.4, kind: "arch" },
});

test(
  "repeated text tool clicks in the empty space around arched art add one text layer",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          id: "arched-group",
          name: "Arched group",
          parentId: "root",
          transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 },
          type: "group",
          visible: true,
        },
        createArchedText("first", { rotation: 0, x: 467.71, y: 633.26 }),
        createArchedText("second", { rotation: -22.73, x: 532.29, y: 501.52 }),
      ] as never)
    );
    const zoom = 0.4456;
    await setViewport(page, { x: -1000, y: 200, zoom });
    const host = await page.locator(".canvas-host").boundingBox();
    if (!host) {
      throw new Error("Missing canvas bounds");
    }

    await page.keyboard.press("t");
    await pauseForUi(page);
    for (const point of [
      { x: 749.81, y: 1010.67 },
      { x: 657.24, y: 1035.38 },
      { x: 569.63, y: 1078.08 },
    ]) {
      await page.mouse.click(
        host.x + (point.x + 1000) * zoom,
        host.y + (point.y - 200) * zoom
      );
      await pauseForUi(page);
    }

    await expect(page.locator("[data-node-id]")).toHaveCount(3);
    await expect
      .poll(async () => (await getStateSnapshot(page)).nodes.length)
      .toBe(4);
  }
);

test(
  "centers the placed text editor over the click point",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);

    const stage = page.getByTestId("canvas-stage");
    const stageBox = await stage.boundingBox();

    expect(stageBox).not.toBeNull();

    if (!stageBox) {
      return;
    }

    const clickPoint = {
      x: stageBox.x + stageBox.width * 0.5,
      y: stageBox.y + 300,
    };

    await page.keyboard.press("t");
    await pauseForUi(page);
    await page.mouse.click(clickPoint.x, clickPoint.y);
    await pauseForUi(page);

    const textInputBox = await page
      .getByTestId("canvas-text-input")
      .boundingBox();

    expect(textInputBox).not.toBeNull();

    if (!textInputBox) {
      return;
    }

    expect(textInputBox.x + textInputBox.width / 2).toBeCloseTo(
      clickPoint.x,
      1
    );
    expect(textInputBox.y + textInputBox.height / 2).toBeCloseTo(
      clickPoint.y,
      1
    );
  }
);
