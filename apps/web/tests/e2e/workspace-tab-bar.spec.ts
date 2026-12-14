import { expect, type Page, test } from "@playwright/test";
import { gotoEditor } from "./helpers/editor";

const BAR_HEIGHT = 48;
const TAB_PILL_HEIGHT = 32;
const DESKTOP_LEFT_INSET = 88;
// Content centers on the bar; the desktop traffic lights match it.
const BAR_CENTER_Y = BAR_HEIGHT / 2;

const activeTab = (page: Page) => page.locator("[data-slot=tab][data-active]");

const addFileTab = async (page: Page, name?: string) => {
  await page.getByRole("button", { name: "New file" }).click();
  if (name) await page.getByLabel("File name").fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
};

const centerY = (page: Page, selector: string) => {
  return page.locator(selector).evaluateAll((elements) => {
    return elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return rect.top + rect.height / 2;
    });
  });
};

const readBarLayout = (page: Page) => {
  return page.evaluate(() => {
    const bar = document.querySelector("[data-titlebar]");
    const canvas = document.querySelector(".canvas-host");
    if (!bar || !canvas) throw new Error("Editor layout is missing");
    const barRect = bar.getBoundingClientRect();
    const active = document.querySelector("[data-slot='tab'][data-active]");

    return {
      menuBg: getComputedStyle(
        bar.querySelector("[aria-label='Open main menu']") as Element
      ).backgroundColor,
      layersBg: getComputedStyle(
        document.querySelector("[data-layers-panel]") as Element
      ).backgroundColor,
      activeBg: active ? getComputedStyle(active).backgroundColor : null,
      bar: { height: barRect.height, top: barRect.top, width: barRect.width },
      barBg: getComputedStyle(bar).backgroundColor,
      canvasBg: getComputedStyle(canvas).backgroundColor,
      groups: [...bar.children].map((group) => {
        const { left, right } = group.getBoundingClientRect();
        const style = getComputedStyle(group);
        return {
          left,
          right,
          background: style.backgroundColor,
          outline: style.outlineStyle,
        };
      }),
      tabs: [...document.querySelectorAll("[data-slot='tab']")].map(
        (element) => {
          const rect = element.getBoundingClientRect();
          return { height: rect.height, top: rect.top };
        }
      ),
    };
  });
};

test.describe("workspace tab bar", () => {
  for (const colorScheme of ["light", "dark"] as const) {
    test(
      `the active tab and thumbnail float on a transparent title bar (${colorScheme})`,
      { tag: ["@workspace"] },
      async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ height: 720, width: 1280 });
        await gotoEditor(page);
        await addFileTab(page);
        await addFileTab(page);
        const layout = await readBarLayout(page);

        expect(layout.bar).toEqual({ height: BAR_HEIGHT, top: 0, width: 1280 });
        expect(layout.tabs).toHaveLength(2);
        for (const tab of layout.tabs) {
          expect(tab).toEqual({
            height: TAB_PILL_HEIGHT,
            top: (BAR_HEIGHT - TAB_PILL_HEIGHT) / 2,
          });
        }
        expect(layout.barBg).toBe("rgba(0, 0, 0, 0)");
        expect(layout.groups).toHaveLength(2);
        const [tabs, actions] = layout.groups;
        expect(tabs.right).toBeLessThan(layout.bar.width / 2);
        expect(actions.left).toBeGreaterThan(layout.bar.width / 2);
        for (const group of layout.groups) {
          expect(group.background).toBe(layout.barBg);
          expect(group.outline).toBe("none");
        }
        expect(layout.menuBg).toBe(layout.layersBg);
        expect(layout.activeBg).toBe(layout.layersBg);
        expect(layout.activeBg).not.toBe(tabs.background);
        expect(layout.activeBg).not.toBe(layout.canvasBg);
      }
    );
  }

  test(
    "Scratchpad has a non-closable title and navigation lives in the menu",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await gotoEditor(page);
      await expect(activeTab(page)).toHaveText("Scratchpad");
      await expect(
        activeTab(page).locator("[data-slot=tab-close]")
      ).toHaveCount(0);
      await expect(
        page.locator("[data-titlebar] button[aria-label=Home]")
      ).toHaveCount(0);
      await page.getByRole("button", { name: "Open main menu" }).click();
      for (const name of ["Home", "Scratchpad"]) {
        await expect(
          page.getByRole("menuitem", { name, exact: true })
        ).toBeVisible();
      }
    }
  );

  test(
    "the new-tab button is a borderless control just after the last tab",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await gotoEditor(page);
      await addFileTab(page);

      const layout = await page.evaluate(() => {
        const last = [...document.querySelectorAll("[data-slot='tab']")].at(-1);
        const button = document.querySelector("button[aria-label='New file']");
        const style = button ? getComputedStyle(button) : null;

        return {
          borders: style
            ? [
                style.borderTopWidth,
                style.borderRightWidth,
                style.borderBottomWidth,
                style.borderLeftWidth,
              ]
            : null,
          buttonLeft: button?.getBoundingClientRect().left,
          buttonSize: button?.getBoundingClientRect().height,
          lastRight: last?.getBoundingClientRect().right,
          radius: style?.borderTopLeftRadius,
        };
      });

      expect(layout.borders).toEqual(["0px", "0px", "0px", "0px"]);
      expect(layout.buttonLeft).toBe((layout.lastRight ?? 0) + 4);
      expect(layout.buttonSize).toBe(24);
      expect(layout.radius).toBe("4px");
    }
  );

  test(
    "tab title, new-tab button, and file thumbnail share one vertical center",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await gotoEditor(page);
      await addFileTab(page);

      await addFileTab(page);
      const centers = [
        ...(await centerY(page, "[data-active] [data-slot=tab-title]")),
        ...(await centerY(page, "[data-active] [data-slot=tab-dirty-dot]")),
        ...(await centerY(page, "button[aria-label='New file'] svg")),
        ...(await centerY(page, ".tab-artwork")),
      ];

      expect(centers).toHaveLength(5);
      for (const center of centers) {
        expect(Math.abs(center - BAR_CENTER_Y)).toBeLessThanOrEqual(1);
      }
    }
  );

  test(
    "the dirty dot and close share the right slot without moving the title",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await gotoEditor(page);
      await addFileTab(page);

      const tab = activeTab(page).first();
      const title = tab.locator("[data-slot='tab-title']");
      const dot = tab.locator("[data-slot='tab-dirty-dot']");
      const close = tab.locator("[data-slot='tab-close']");
      const opacity = (locator) =>
        locator.evaluate((element) => getComputedStyle(element).opacity);

      // Untitled tabs stay dirty until saved: the dot shows, close waits.
      await page.mouse.move(640, 400);
      await expect.poll(() => opacity(dot)).toBe("1");
      expect(await opacity(close)).toBe("0");
      const titleBefore = await title.boundingBox();
      const dotBox = await dot.boundingBox();
      const closeBox = await close.boundingBox();
      const tabBox = await tab.boundingBox();

      expect(
        Math.abs(
          dotBox.x + dotBox.width / 2 - (closeBox.x + closeBox.width / 2)
        )
      ).toBeLessThanOrEqual(0.5);
      expect(dotBox.x).toBeGreaterThan(titleBefore.x + titleBefore.width);
      expect(dotBox.width).toBeLessThanOrEqual(6);
      const colors = await tab.evaluate((element) => ({
        dot: getComputedStyle(
          element.querySelector("[data-slot='tab-dirty-dot']") as Element
        ).backgroundColor,
        title: getComputedStyle(
          element.querySelector("[data-slot='tab-title']") as Element
        ).color,
      }));
      // Muted, not the foreground ink.
      expect(colors.dot).not.toBe(colors.title);
      expect(colors.dot).not.toBe("rgb(0, 0, 0)");
      expect(closeBox.x + closeBox.width).toBeLessThanOrEqual(
        tabBox.x + tabBox.width
      );

      await tab.hover();
      await expect.poll(() => opacity(close)).toBe("1");
      expect(await opacity(dot)).toBe("0");
      expect(await title.boundingBox()).toEqual(titleBefore);

      await close.click();
      const prompt = page.getByRole("dialog");
      await expect(prompt).toBeVisible();
      await prompt.getByRole("button", { name: "Cancel" }).click();
      await expect(prompt).toHaveCount(0);
      await expect(activeTab(page)).toHaveCount(1);
    }
  );

  test(
    "selecting a thumbnail expands it in place and keeps the new file button still",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await gotoEditor(page);
      for (const name of ["First", "Second", "Third"])
        await addFileTab(page, name);
      const tabs = page.locator("[data-workspace-tabs] [data-slot=tab]");
      const triggers = tabs.locator("[data-slot=tab-trigger]");
      const add = page.getByRole("button", { name: "New file" });
      const widths = () =>
        tabs.evaluateAll((elements) =>
          elements.map((element) => element.getBoundingClientRect().width)
        );
      await expect.poll(widths).toEqual([40, 40, 180]);
      const bounds = await add.boundingBox();
      const middle = triggers.nth(1);
      const thumb = await middle.locator(".tab-artwork").elementHandle();
      await middle.click();
      await expect(activeTab(page)).toHaveText("Second");
      await expect.poll(widths).toEqual([40, 180, 40]);
      expect(
        await thumb.evaluate((el) =>
          el.closest("button")?.getAttribute("aria-current")
        )
      ).toBe("page");
      await expect(triggers).toHaveText(["First", "Second", "Third"]);
      expect(await add.boundingBox()).toEqual(bounds);
      await middle.click();
      await expect(page.getByRole("menu")).toHaveCount(0);
      await expect(middle).not.toHaveAttribute("aria-haspopup", "menu");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await triggers.first().press("Enter");
      await expect(activeTab(page)).toHaveText("First");
      expect(await widths()).toEqual([180, 40, 40]);
    }
  );

  test(
    "overflow keeps the selected file and the add button in view",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await page.setViewportSize({ height: 720, width: 480 });
      await gotoEditor(page);
      for (let index = 0; index < 5; index += 1) await addFileTab(page);
      await expect(page.locator(".tab-preview")).toHaveCount(4);
      await expect(activeTab(page)).toBeInViewport({ ratio: 0.99 });
      const overflow = await page
        .locator(".tab-previews")
        .evaluate((element) => ({
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
        }));
      expect(overflow.scrollWidth).toBeGreaterThan(overflow.clientWidth);
      await expect(
        page.getByRole("button", { name: "New file" })
      ).toBeInViewport();
      await page
        .locator(".tab-preview [data-slot=tab-trigger]")
        .first()
        .click();
      await expect(page.locator("[data-slot=tab]").first()).toHaveAttribute(
        "data-active",
        "true"
      );
      await expect(activeTab(page)).toBeInViewport({ ratio: 0.99 });
    }
  );

  test(
    "focusing a tab makes it the active document",
    { tag: ["@workspace", "@smoke"] },
    async ({ page }) => {
      await gotoEditor(page);
      await addFileTab(page);

      const title = await activeTab(page)
        .locator("[data-slot=tab-title]")
        .textContent();
      if (!title) throw new Error("Missing file title");
      await expect(activeTab(page).locator(".tab-artwork img")).toHaveCount(0);
      await page.evaluate(() => {
        window.__PUNCHPRESS_EDITOR__?.nodes.addShape(
          { x: 300, y: 300 },
          "polygon"
        );
      });
      await expect(activeTab(page).locator(".tab-artwork img")).toBeVisible();
      await page.getByRole("button", { name: "Open main menu" }).click();
      await page
        .getByRole("menuitem", { name: "Scratchpad", exact: true })
        .click();
      await expect(activeTab(page)).toHaveText("Scratchpad");
      const preview = page
        .locator(".tab-preview")
        .getByRole("button", { name: title, exact: true });
      await expect(preview.locator("img")).toBeVisible();
      await preview.hover();
      const tooltip = page.locator("[data-slot=tooltip-popup]");
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toHaveText(title);
      await preview.click();
      await expect(activeTab(page)).toHaveText(title);
      await expect(
        activeTab(page).locator("[data-slot=tab-trigger]")
      ).toHaveAttribute("aria-current", "page");
      await page.getByRole("button", { name: "Open main menu" }).click();
      await page
        .getByRole("menuitem", { name: "Scratchpad", exact: true })
        .click();
      await preview.hover();
      await page.locator(".tab-preview [data-slot=tab-close]").click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Cancel" })
        .click();
      await expect(activeTab(page)).toHaveText(title);
      await expect(activeTab(page)).toHaveAttribute("data-dirty", "true");
    }
  );
});

test.describe("desktop title bar", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "electron", {
        configurable: true,
        value: { versions: { electron: "test" } },
      });
    });
  });

  test(
    "title bar controls start after the traffic lights",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await gotoEditor(page);

      const firstControlLeft = await page.evaluate(() => {
        const control = document.querySelector("[data-titlebar] button");

        return control?.getBoundingClientRect().left;
      });

      expect(firstControlLeft).toBeGreaterThanOrEqual(DESKTOP_LEFT_INSET);
    }
  );

  test(
    "Home drags across both sides of Search while its controls stay interactive",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await page.goto("/");
      const search = page.getByRole("textbox", { name: "Search designs" });
      const options = page.getByRole("button", { name: "View options" });
      await expect(search).toBeVisible();
      const regions = await search.evaluate((input) => {
        const { left, right, y, height } = input.getBoundingClientRect();
        const regionAt = (x: number, top: number) => {
          let element = document.elementFromPoint(x, top);
          while (element) {
            const region =
              getComputedStyle(element).getPropertyValue("app-region");
            if (region === "no-drag" || region === "drag") return region;
            element = element.parentElement;
          }
          return null;
        };
        return {
          empty: [left - 64, right + 64].flatMap((x) =>
            [y, y + height / 2, y + height - 1].map((top) => regionAt(x, top))
          ),
          input: regionAt((left + right) / 2, y + height / 2),
        };
      });
      expect(regions.empty).toEqual(new Array<string>(6).fill("drag"));
      expect(regions.input).toBe("no-drag");
      await expect(options).toHaveCSS("app-region", "no-drag");
      await options.click();
      await expect(page.getByText("Preview size")).toBeVisible();
    }
  );

  test(
    "empty bar space drags the window and tab controls opt out",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await gotoEditor(page);
      await addFileTab(page);

      await addFileTab(page);
      await addFileTab(page);
      const regions = await page.evaluate(() => {
        const region = (selector: string) =>
          [...document.querySelectorAll(selector)].map((element) =>
            getComputedStyle(element).getPropertyValue("app-region")
          );

        return {
          bar: region("[data-titlebar]"),
          newFile: region("button[aria-label='New file']"),
          strip: region("[data-workspace-tabs]"),
          tabs: region("[data-workspace-tabs] [data-slot=tab]"),
        };
      });

      expect(regions.bar).toEqual(["drag"]);
      // app-region does not inherit; the strip just must not opt out of the bar.
      expect(regions.strip).not.toContain("no-drag");
      expect(regions.tabs).toEqual(["no-drag", "no-drag", "no-drag"]);
      expect(regions.newFile).toEqual(["no-drag"]);
    }
  );
});
