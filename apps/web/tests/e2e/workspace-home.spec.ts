import { expect, type Page, test } from "@playwright/test";

const firstDesignName = /^Design 0 /;

const goHome = async (page: Page) => {
  await page.getByRole("button", { name: "Open main menu" }).click();
  await page.getByRole("menuitem", { name: "Home", exact: true }).click();
};

test(
  "Home opens independently of the Scratchpad and creates files",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Open", exact: true })
    ).toBeVisible();
    await expect(page.getByTestId("canvas-stage")).toHaveCount(0);
    await page.getByRole("button", { name: "New File", exact: true }).click();
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(page.getByTestId("canvas-stage")).toBeVisible();
    await goHome(page);
    await expect(page.getByTestId("canvas-stage")).toBeHidden();
    await page.keyboard.press("/");
    await expect(page.getByLabel("Search designs")).toBeFocused();
    await expect(
      page.getByRole("button", { name: "Scratchpad", exact: true })
    ).toBeVisible();
  }
);

test(
  "recent files scroll vertically through long history and filter by name",
  { tag: ["@workspace"] },
  async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "electron", {
        value: {
          documentFiles: {
            openRecentDocument: (filePath: string) =>
              Promise.resolve({
                fileName: "Design 0.svg",
                fileHandle: filePath,
                contents: new TextEncoder().encode(
                  '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="200"><rect width="110" height="200" fill="red"/></svg>'
                ).buffer,
              }),
            getRecentDocuments: () =>
              Promise.resolve(
                Array.from({ length: 2000 }, (_, i) => ({
                  fileName: "Design " + i + ".svg",
                  filePath: "/design-" + i + ".svg",
                  lastOpenedAt: new Date(
                    Date.now() - i * 86400000
                  ).toISOString(),
                }))
              ),
            getRecentPreview: () =>
              Promise.resolve(
                new TextEncoder().encode(
                  '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="200"><rect width="110" height="200" fill="red"/></svg>'
                ).buffer
              ),
          },
        },
      });
    });
    await page.goto("/");
    const last = page.getByRole("button", { name: "Design 1999" });
    await expect(
      page.getByRole("button", { name: firstDesignName }).locator("img")
    ).toBeVisible();
    await expect(last).toHaveCount(0);
    const viewport = page.locator(".home-viewport");
    const ruler = page.getByRole("slider");
    const bounds = await viewport.evaluate((element) => ({
      top: element.getBoundingClientRect().top,
      limit: element.scrollHeight - element.clientHeight,
    }));
    expect(bounds.top).toBe(0);
    await expect(ruler).toHaveAttribute("max", String(bounds.limit));
    await ruler.press("End");
    await expect(last).toBeInViewport();
    await expect(viewport).toHaveJSProperty("scrollTop", bounds.limit);
    await page.keyboard.press("/");
    const search = page.getByRole("textbox", { name: "Search designs" });
    await expect(search).toBeFocused();
    await search.fill("Design 1024");
    await expect(
      page.getByRole("button", { name: "Design 1024" })
    ).toBeVisible();
    await expect(last).toHaveCount(0);
    await expect(page.getByRole("slider")).toHaveCount(0);
    await search.press("Escape");
    await expect(page.getByRole("slider")).toBeVisible();
    await page.getByRole("button", { name: firstDesignName }).click();
    await expect(page.getByTestId("canvas-stage")).toBeVisible();
    await goHome(page);
    await expect(search).toBeVisible();
    await page.getByRole("button", { name: "Scratchpad", exact: true }).click();
    await goHome(page);
    await page.keyboard.press("/");
    await expect(search).toBeFocused();
  }
);
