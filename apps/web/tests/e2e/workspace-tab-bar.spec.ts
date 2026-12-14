import { expect, type Page, test } from "@playwright/test";
import { gotoEditor } from "./helpers/editor";

const BAR_HEIGHT = 48;
const TAB_PILL_HEIGHT = 32;
const DESKTOP_LEFT_INSET = 88;
// Content centers on the bar; the desktop traffic lights match it.
const BAR_CENTER_Y = BAR_HEIGHT / 2;

const fileTabs = (page: Page) =>
  page.locator("[data-slot='tab']:has([data-slot='tab-title'])");

const addFileTab = async (page: Page) => {
  await page.getByRole("button", { name: "New file" }).click();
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
      `tabs are pills centered in the bar and the active one lifts off it (${colorScheme})`,
      { tag: ["@workspace"] },
      async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await page.setViewportSize({ height: 720, width: 1280 });
        await gotoEditor(page);
        await addFileTab(page);
        const layout = await readBarLayout(page);

        expect(layout.bar).toEqual({ height: BAR_HEIGHT, top: 0, width: 1280 });
        expect(layout.tabs).toHaveLength(3);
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
          expect(group.background).toBe(layout.canvasBg);
          expect(group.outline).toBe("none");
        }
        expect(layout.activeBg).not.toBe(tabs.background);
      }
    );
  }

  test(
    "the Scratchpad icon renders at 16px",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await gotoEditor(page);

      const icon = await page
        .locator("button[aria-label='Scratchpad'] svg")
        .boundingBox();

      expect(icon?.width).toBe(16);
      expect(icon?.height).toBe(16);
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
    "tab title, new-tab button, and scratchpad share one vertical center",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await gotoEditor(page);
      await addFileTab(page);

      const centers = [
        ...(await centerY(page, "[data-slot='tab-title']")),
        ...(await centerY(page, "[data-slot='tab-dirty-dot']")),
        ...(await centerY(page, "button[aria-label='New file'] svg")),
        ...(await centerY(page, "button[aria-label='Scratchpad'] svg")),
      ];

      expect(centers).toHaveLength(4);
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

      const tab = fileTabs(page).first();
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
      await expect(fileTabs(page)).toHaveCount(1);
    }
  );

  test(
    "tabs fit their content within the width clamps and overflow scrolls",
    { tag: ["@workspace"] },
    async ({ page }) => {
      await page.setViewportSize({ height: 720, width: 1280 });
      await gotoEditor(page);
      await addFileTab(page);

      const measure = () =>
        fileTabs(page).evaluateAll((elements) =>
          elements.map((element) => {
            const style = getComputedStyle(element);
            const trigger = element.querySelector("[data-slot='tab-trigger']");
            const title = element.querySelector("[data-slot='tab-title']");
            const marker = trigger?.firstElementChild;
            const triggerStyle = trigger ? getComputedStyle(trigger) : null;

            return {
              contentWidth:
                Number.parseFloat(triggerStyle?.paddingLeft ?? "0") +
                (title?.scrollWidth ?? 0) +
                (marker
                  ? marker.getBoundingClientRect().width +
                    Number.parseFloat(getComputedStyle(marker).marginRight)
                  : 0) +
                Number.parseFloat(triggerStyle?.paddingRight ?? "0") +
                Number.parseFloat(style.borderLeftWidth) +
                Number.parseFloat(style.borderRightWidth),
              maxWidth: style.maxWidth,
              minWidth: style.minWidth,
              width: element.getBoundingClientRect().width,
            };
          })
        );

      const [tab] = await measure();
      expect(tab.minWidth).toBe("96px");
      expect(tab.maxWidth).toBe("200px");
      // Content-fit: padding, title, and the reserved slot; no empty void.
      expect(Math.abs(tab.width - tab.contentWidth)).toBeLessThanOrEqual(1);
      expect(tab.width).toBeLessThan(200);

      await page.setViewportSize({ height: 720, width: 480 });
      for (let index = 0; index < 4; index += 1) {
        await addFileTab(page);
      }

      for (const { width } of await measure()) {
        expect(width).toBeGreaterThanOrEqual(96);
        expect(width).toBeLessThan(tab.width);
      }
      const overflow = await page
        .locator("[data-slot='tab']:has([data-slot='tab-title'])")
        .first()
        .locator("..")
        .evaluate((element) => ({
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
        }));
      expect(overflow.scrollWidth).toBeGreaterThan(overflow.clientWidth);
      await expect(
        page.getByRole("button", { name: "New file" })
      ).toBeInViewport();
    }
  );

  test(
    "focusing a tab makes it the active document",
    { tag: ["@workspace", "@smoke"] },
    async ({ page }) => {
      await gotoEditor(page);
      await addFileTab(page);

      const scratchpad = page.getByRole("button", { name: "Scratchpad" });
      await scratchpad.click();
      await expect(scratchpad).toHaveAttribute("aria-current", "page");
      await expect(
        fileTabs(page).first().locator("[data-slot='tab-trigger']")
      ).not.toHaveAttribute("aria-current", "page");

      await fileTabs(page).first().locator("[data-slot='tab-trigger']").click();
      await expect(scratchpad).not.toHaveAttribute("aria-current", "page");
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
