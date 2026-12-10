import { expect, type Page, test } from "@playwright/test";

const HOST_STYLE_PROPERTIES = [
  "background-color",
  "border-color",
  "box-sizing",
  "color",
  "cursor",
  "font-family",
  "font-size",
  "line-height",
  "margin",
  "padding",
];

const consoleErrors = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  const errors: string[] = [];
  consoleErrors.set(page, errors);
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("pageerror", (error) => errors.push(error.message));
});

test.afterEach(({ page }) => {
  expect(consoleErrors.get(page)).toEqual([]);
});

test("keyboard, undo, and focus stay with the editor the user is in", async ({
  page,
}) => {
  await mountEditors(page);

  await page.locator(editorCanvas("a")).click({ position: { x: 40, y: 40 } });
  await page.keyboard.press("r");
  await dragOnCanvas(page, "a");
  expect(await readEditors(page)).toEqual({
    a: { focused: true, nodes: 1 },
    b: { focused: false, nodes: 0 },
  });

  await page
    .locator('[data-host-editor="b"]')
    .getByRole("button", { name: "Rectangle" })
    .click();
  await dragOnCanvas(page, "b");
  expect(await readEditors(page)).toEqual({
    a: { focused: false, nodes: 1 },
    b: { focused: true, nodes: 1 },
  });

  await page.keyboard.press("ControlOrMeta+z");
  expect(await readEditors(page)).toEqual({
    a: { focused: false, nodes: 1 },
    b: { focused: true, nodes: 0 },
  });

  await page.locator(editorCanvas("a")).click({ position: { x: 40, y: 40 } });
  await page.keyboard.press("ControlOrMeta+z");
  expect(await readEditors(page)).toEqual({
    a: { focused: true, nodes: 0 },
    b: { focused: false, nodes: 0 },
  });
});

test("mounting editors leaves host styles alone and themes each container", async ({
  page,
}) => {
  await page.goto("/");
  const before = await readHostStyles(page);

  await mountEditors(page);

  expect(await readHostStyles(page)).toEqual(before);
  expect(before.root).toEqual({
    className: "dark",
    style: null,
    theme: "dark",
  });

  const containers = await page.evaluate(() =>
    [...document.querySelectorAll(".pp-container")].map((container) => ({
      background: getComputedStyle(container).backgroundColor,
      theme: [...container.classList].find((name) =>
        name.startsWith("pp-theme__")
      ),
    }))
  );
  expect(containers).toEqual([
    { background: "oklch(0.985 0 0)", theme: "pp-theme__light" },
    {
      background: "color(srgb 0.0874078 0.0874233 0.0874248)",
      theme: "pp-theme__dark",
    },
  ]);
});

test("unmounting one editor runs its cleanup and leaves the other working", async ({
  page,
}) => {
  await mountEditors(page);

  await page.getByRole("button", { name: "Unmount B" }).click();
  await expect(page.locator(".pp-container")).toHaveCount(1);
  expect(await page.evaluate(() => window.__EMBED__.cleanups)).toEqual(["b"]);

  await page.locator(editorCanvas("a")).click({ position: { x: 40, y: 40 } });
  await page.keyboard.press("r");
  await dragOnCanvas(page, "a");
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  expect(await page.evaluate(() => window.__EMBED__.a?.nodes.length)).toBe(1);
});

const editorCanvas = (id: "a" | "b") =>
  `[data-host-editor="${id}"] .pp-container`;

const mountEditors = async (page: Page) => {
  if (page.url() === "about:blank") {
    await page.goto("/");
  }

  await page.getByRole("button", { name: "Mount editors" }).click();
  await page.waitForFunction(
    () =>
      window.__EMBED__?.a?.bootstrapState === "ready" &&
      window.__EMBED__?.b?.bootstrapState === "ready"
  );
};

const dragOnCanvas = async (page: Page, id: "a" | "b") => {
  const box = await page.locator(editorCanvas(id)).boundingBox();

  if (!box) {
    throw new Error(`editor ${id} has no layout box`);
  }

  await page.mouse.move(box.x + 150, box.y + 150);
  await page.mouse.down();
  await page.mouse.move(box.x + 260, box.y + 240, { steps: 8 });
  await page.mouse.up();
};

const readEditors = (page: Page) =>
  page.evaluate(() => {
    const read = (editor) => ({
      focused: editor.getIsFocused(),
      nodes: editor.nodes.length,
    });

    return { a: read(window.__EMBED__.a), b: read(window.__EMBED__.b) };
  });

const readHostStyles = (page: Page) =>
  page.evaluate((properties) => {
    const read = (selector: string) => {
      const style = getComputedStyle(document.querySelector(selector));
      return Object.fromEntries(
        properties.map((name) => [name, style.getPropertyValue(name)])
      );
    };
    const root = document.documentElement;

    return {
      body: read("body"),
      button: read("main > p > button"),
      heading: read("h1"),
      html: read("html"),
      input: read("main > p > input"),
      root: {
        className: root.className,
        style: root.getAttribute("style"),
        theme: root.dataset.theme,
      },
    };
  }, HOST_STYLE_PROPERTIES);
