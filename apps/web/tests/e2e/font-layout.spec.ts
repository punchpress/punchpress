import { expect, test } from "@playwright/test";
import {
  gotoEditor,
  loadDocumentFixture,
  serializeDocument,
} from "./helpers/editor";

test(
  "specimen columns stay fixed through long copy, resizing and reload",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    const picker = page.getByRole("dialog", { name: "Fonts", exact: true });
    const button = (name: string) =>
      picker.getByRole("button", { name, exact: true });
    const open = async () => {
      await loadDocumentFixture(page, "font-picker.svg");
      await page.getByRole("button", { name: "FONT TEST" }).first().click();
      await page
        .getByRole("textbox", { name: "Text", exact: true })
        .fill("DAISY & DUSTY");
      await page.getByRole("button", { name: "Arial", exact: true }).click();
      await expect(picker).toBeVisible();
    };
    await open();
    const before = await serializeDocument(page);
    const y = async (name: string) =>
      Math.round((await button(name).boundingBox())?.y ?? -1);
    const first = "Source Sans Pro";
    await expect(button("2 columns")).toHaveAttribute("aria-pressed", "true");
    await expect(button(first)).toContainText("DAISY & DUSTY");
    const y1 = await y(first);
    const y2 = await y("Arial");
    const y3 = await y("PunchPress Sans");
    expect(new Set([y1, y2, y3]).size).toBe(2);
    await button("3 columns").click();
    await button("Preview").click();
    await picker
      .getByLabel("Preview text")
      .fill("DAISY & DUSTY AT THE SEASIDE");
    const size = picker.getByLabel("Preview size");
    await size.press("ArrowUp");
    await expect(size).toHaveAttribute("aria-valuenow", "23");
    await expect(button("3 columns")).toHaveAttribute("aria-pressed", "true");
    expect(await y(first)).toBe(await y("PunchPress Sans"));
    expect(await y(first)).toBe(await y("Arial"));
    await button("Quick picker").click();
    await button("Specimen sheet").click();
    await expect(button("3 columns")).toHaveAttribute("aria-pressed", "true");
    await picker.getByLabel("Search fonts").focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const audition = () =>
      page.evaluate(() => {
        const e = window.__PUNCHPRESS_EDITOR__;
        return e?.nodes.fonts.getAudition(e.selection.id)?.font.fullName;
      });
    await expect.poll(audition).toBe("PunchPress Sans");
    await page.keyboard.press("Escape");
    expect(await serializeDocument(page)).toEqual(before);
    await gotoEditor(page);
    await open();
    await expect(button("3 columns")).toHaveAttribute("aria-pressed", "true");
    await button("1 column").click();
    expect(
      new Set([await y(first), await y("Arial"), await y("PunchPress Sans")])
        .size
    ).toBe(3);
  }
);
test(
  "returning from a style keeps the same family and search in view",
  { tag: ["@text"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "font-picker.svg");
    await page.getByRole("button", { name: "FONT TEST" }).first().click();
    await page.evaluate(() => {
      const fonts = Array.from({ length: 60 }, (_, index) => {
        const family = "Family " + Math.floor(index / 2);
        const style = index % 2 ? "Regular" : "Italic";
        const fullName = family + " " + style;
        const postscriptName = fullName.replaceAll(" ", "");
        return {
          family,
          style,
          fullName,
          postscriptName,
          id: postscriptName.toLowerCase(),
        };
      });
      window.__PUNCHPRESS_EDITOR__?.nodes.fonts.applyLocalCatalog({
        state: "ready",
        fonts,
        error: "",
      });
    });
    await page.getByRole("button", { name: "Arial", exact: true }).click();
    const picker = page.getByRole("dialog", { name: "Fonts", exact: true });
    const search = picker.getByRole("textbox", { name: "Search fonts" });
    await search.fill("Family");
    await page.mouse.move(0, 0);
    for (let i = 0; i < 10; i++) await search.press("ArrowDown");
    const styles = picker.getByRole("button", {
      name: "Show styles of Family 18",
      exact: true,
    });
    await expect(styles).toBeInViewport();
    const position = await styles.boundingBox();
    await styles.click();
    await expect(picker.getByText("Italic", { exact: true })).toBeVisible();
    await search.fill("Italic");
    await expect(picker.getByText("Regular", { exact: true })).toHaveCount(0);
    await search.press("Escape");
    await expect(search).toHaveValue("Family");
    await expect(styles).toBeInViewport();
    expect((await styles.boundingBox())?.y).toBe(position?.y);
  }
);
