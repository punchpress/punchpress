import { expect, test } from "@playwright/test";
import {
  dragLayerBelow,
  getDebugDump,
  getLayerRows,
  getStateSnapshot,
  gotoEditor,
  loadDocumentFixture,
  pauseForUi,
  waitForNodeReady,
} from "./helpers/editor";

test(
  "reordering layers updates canvas stacking order",
  { tag: ["@layers", "@smoke"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "layer-order.svg");
    const backNodeId = "reorder-back-node";
    const frontNodeId = "reorder-front-node";

    await waitForNodeReady(page, backNodeId);
    await waitForNodeReady(page, frontNodeId);

    const expectOrder = async (top: string, bottom: string) => {
      await expect
        .poll(async () => ({
          layers: (await getLayerRows(page)).map((row) => row.id),
          paintOrder: (await getStateSnapshot(page)).nodes.map(
            (node) => node.id
          ),
        }))
        .toEqual({ layers: [top, bottom], paintOrder: [bottom, top] });
    };

    await expectOrder(frontNodeId, backNodeId);
    await dragLayerBelow(page, "Front layer", "Back layer");
    await expectOrder(backNodeId, frontNodeId);
    await page.keyboard.press("ControlOrMeta+z");
    await expectOrder(frontNodeId, backNodeId);
  }
);

test(
  "reordering layers within a group updates the grouped child order",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "group-basic.svg");
    const firstNodeId = "basic-group-first-node";
    const secondNodeId = "basic-group-second-node";

    await waitForNodeReady(page, firstNodeId);
    await waitForNodeReady(page, secondNodeId);

    await dragLayerBelow(page, "Second", "First");
    await pauseForUi(page);

    await expect
      .poll(async () => {
        const dump = await getDebugDump(page);
        return dump?.nodes
          ?.filter((node) => node.parentId === "basic-group-node")
          .map((node) => node.id);
      })
      .toEqual([secondNodeId, firstNodeId]);
  }
);

test(
  "moving an unrelated layer around a group does not renumber the group label",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "group-label-stability.svg");

    await expect(
      page.getByRole("button", { name: "Label Group" })
    ).toBeVisible();

    await dragLayerBelow(page, "Loose layer", "Label Group");
    await pauseForUi(page);

    await expect(
      page.getByRole("button", { name: "Label Group" })
    ).toBeVisible();
  }
);

test(
  "renaming a group keeps the explicit name",
  { tag: ["@layers"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "group-basic.svg");

    await page.getByRole("button", { name: "Basic Group" }).click({
      button: "right",
    });
    await page.getByRole("menuitem", { name: "Rename group…" }).click();
    const renameInput = page.locator("[data-layers-panel] input").first();
    await expect(renameInput).toBeVisible();
    await expect(renameInput).toHaveValue("Basic Group");
    await renameInput.fill("Hero lockup");
    await renameInput.press("Enter");

    await expect(
      page.getByRole("button", { name: "Hero lockup" })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Basic Group" })).toHaveCount(
      0
    );
  }
);
