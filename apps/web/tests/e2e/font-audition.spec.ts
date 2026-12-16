import { expect, test } from "@playwright/test";
import {
  gotoEditor,
  loadDocumentFixture,
  serializeDocument,
} from "./helpers/editor";

test(
  "keyboard and pointer auditions keep warped artwork temporary until Enter",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "font-picker.svg");
    await page.getByRole("button", { name: "FONT TEST" }).first().click();
    const before = await serializeDocument(page);
    const path = page.locator('[data-node-id="font-picker-node"] path').first();
    await expect(path).toBeVisible();
    const original = await path.getAttribute("d");
    const trigger = page.getByRole("button", { name: "Arial", exact: true });
    await trigger.click();
    const search = page.getByRole("textbox", { name: "Search fonts" });
    await expect(search).toBeFocused();
    await search.fill("Source Sans");
    const row = page.getByRole("button", {
      name: "Source Sans Pro",
      exact: true,
    });
    await row.hover();
    await expect.poll(() => path.getAttribute("d")).not.toBe(original);
    expect(await serializeDocument(page)).toEqual(before);
    await search.press("Escape");
    await expect(search).toHaveCount(0);
    await expect.poll(() => path.getAttribute("d")).toBe(original);
    expect(await serializeDocument(page)).toEqual(before);
    await trigger.click();
    await search.fill("Source Sans");
    await search.press("ArrowDown");
    await expect.poll(() => path.getAttribute("d")).not.toBe(original);
    await page.keyboard.down("Space");
    await expect.poll(() => path.getAttribute("d")).toBe(original);
    await page.keyboard.up("Space");
    await expect.poll(() => path.getAttribute("d")).not.toBe(original);
    await expect(search).toHaveValue("Source Sans");
    await page.getByRole("button", { name: "Quick picker" }).click();
    await expect(search).toHaveValue("Source Sans");
    await expect(search).toBeFocused();
    await expect(row).toContainText("Source Sans Pro");
    expect(await serializeDocument(page)).toEqual(before);
    await search.press("Enter");
    await expect(search).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Source Sans Pro" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Source Sans Pro" }).click();
    await page.getByRole("button", { name: "Specimen sheet" }).click();
    await expect(search).toBeFocused();
    await search.press("Escape");
    await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.history.undo());
    expect(await serializeDocument(page)).toEqual(before);
  }
);
test(
  "auditioning from inline editing keeps live art visible until Escape",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page.getByRole("button", { name: "Text (T)" }).click();
    await page
      .getByTestId("canvas-stage")
      .click({ position: { x: 410, y: 315 } });
    const text = page.getByTestId("canvas-text-input");
    await expect(text).toBeAttached();
    const original = await serializeDocument(page);
    const face = JSON.parse(original).records.find(
      (node) => node.type === "text"
    ).font.fullName;
    await page.getByRole("button", { name: face, exact: true }).click();
    const search = page.getByRole("textbox", { name: "Search fonts" });
    await search.fill("PunchPress Sans");
    await search.press("ArrowDown");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const e = window.__PUNCHPRESS_EDITOR__;
          return e?.nodes.fonts.getAudition(e.selection.id)?.font.fullName;
        })
      )
      .toBe("PunchPress Sans");
    await expect(page.locator("[data-node-id] path").first()).toBeVisible();
    await expect(page.getByTestId("canvas-text-caret")).toHaveCount(0);
    await search.press("Escape");
    expect(await serializeDocument(page)).toBe(original);
  }
);

test(
  "file fonts by click and drag without applying them, then browse the collection",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "font-picker.svg");
    await page.getByRole("button", { name: "FONT TEST" }).first().click();
    const original = await serializeDocument(page);
    const open = page.getByRole("button", { name: "Arial", exact: true });
    await open.click();
    const picker = page.getByRole("dialog", { name: "Fonts", exact: true });
    const face = (name: string) =>
      picker.getByRole("button", { name, exact: true });
    await face("Source Sans Pro").hover();
    await face("Collections for Source Sans Pro").click();
    const collection = face("Print styles");
    await picker.getByPlaceholder("New collection").fill("Print styles");
    await face("Create collection").click();
    await expect(collection).toHaveAttribute("aria-pressed", "true");
    await collection.click();
    await expect(collection).toHaveAttribute("aria-pressed", "false");
    await collection.click();
    await face("Done").click();
    const source = face("PunchPress Sans");
    await source.hover();
    const bounds = await source.boundingBox();
    if (!bounds) throw new Error("Missing font specimen");
    await page.mouse.down();
    await page.mouse.move(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2 + 14,
      { steps: 4 }
    );
    await expect(collection).toBeVisible();
    const stack = await collection.boundingBox();
    if (!stack) throw new Error("Missing collection stack");
    await page.mouse.move(
      stack.x + stack.width / 2,
      stack.y + stack.height / 2,
      { steps: 6 }
    );
    await page.mouse.up();
    await expect(collection).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(picker).toBeVisible();
    await page.keyboard.press("Escape");
    await open.click();
    await face("Font options").click();
    await face("Font library").click();
    await collection.click();
    await expect(face("Source Sans Pro")).toBeVisible();
    await expect(face("PunchPress Sans")).toBeVisible();
    await expect(face("Arial")).toHaveCount(0);
    expect(await serializeDocument(page)).toEqual(original);
  }
);
