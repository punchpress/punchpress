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

test(
  "keyboard, undo, and focus stay with the editor the user is in",
  { tag: ["@embed"] },
  async ({ page }) => {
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
      .getByRole("button", { name: "Shape" })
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
  }
);

test(
  "focusing one editor after using the other's chrome leaves one focused",
  { tag: ["@embed"] },
  async ({ page }) => {
    await mountEditors(page);

    await page
      .locator('[data-host-editor="a"]')
      .getByRole("button", { name: "Shape" })
      .click();
    await page.evaluate(() => window.__EMBED__.b?.focus());

    expect(await readEditors(page)).toEqual({
      a: { focused: false, nodes: 0 },
      b: { focused: true, nodes: 0 },
    });
  }
);

test(
  "pressing a portaled menu marked as an editor's chrome keeps it focused",
  { tag: ["@embed"] },
  async ({ page }) => {
    await mountEditors(page);
    await page.locator(editorCanvas("a")).click({ position: { x: 40, y: 40 } });
    await page.evaluate(() => {
      const menu = document.createElement("div");
      menu.setAttribute("data-pp-chrome", window.__EMBED__.a?.id ?? "");
      menu.innerHTML = '<button type="button">Portaled option</button>';
      document.body.append(menu);
    });

    await page.getByRole("button", { name: "Portaled option" }).click();

    expect(await readEditors(page)).toEqual({
      a: { focused: true, nodes: 0 },
      b: { focused: false, nodes: 0 },
    });
  }
);

test(
  "a drag starting on the host page selects nothing in either editor",
  { tag: ["@embed"] },
  async ({ page }) => {
    await mountEditors(page);
    await page.locator(editorCanvas("a")).click({ position: { x: 40, y: 40 } });
    await page.keyboard.press("r");
    await dragOnCanvas(page, "a");
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.__EMBED__.a?.selection.set([]));
    const box = await page.locator(editorCanvas("a")).boundingBox();

    if (!box) {
      throw new Error("editor a has no layout box");
    }

    await page.mouse.move(box.x - 12, box.y + 100);
    await page.mouse.down();
    await page.mouse.move(box.x + 320, box.y + 320, { steps: 8 });
    await page.mouse.up();

    expect(
      await page.evaluate(() => ({
        a: window.__EMBED__.a?.selection.ids,
        b: window.__EMBED__.b?.selection.ids,
      }))
    ).toEqual({ a: [], b: [] });
  }
);

test(
  "font faces the host passes after mount become available fonts",
  { tag: ["@embed"] },
  async ({ page }) => {
    await mountEditors(page);
    await page.evaluate(() =>
      window.__EMBED__.setFontFaces.a?.([
        {
          family: "Host Sans",
          src: { url: "/host-sans.woff2" },
          weight: "bold",
        },
      ])
    );

    await expect
      .poll(() =>
        page.evaluate(() =>
          ["a", "b"].map((id) =>
            window.__EMBED__[id as "a" | "b"]?.nodes.fonts.getAvailability({
              family: "Host Sans",
              fullName: "Host Sans Bold",
              postscriptName: "HostSans-Bold",
              style: "Bold",
            })
          )
        )
      )
      .toEqual(["available", "action-required"]);
  }
);

test(
  "mounting editors leaves host styles alone and themes each container",
  { tag: ["@embed"] },
  async ({ page }) => {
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
  }
);

test(
  "unmounting one editor runs its cleanup and leaves the other working",
  { tag: ["@embed"] },
  async ({ page }) => {
    await mountEditors(page);

    await page.getByRole("button", { name: "Unmount B" }).click();
    await expect(page.locator(".pp-container")).toHaveCount(1);
    expect(await page.evaluate(() => window.__EMBED__.cleanups)).toEqual(["b"]);

    await page.locator(editorCanvas("a")).click({ position: { x: 40, y: 40 } });
    await page.keyboard.press("r");
    await dragOnCanvas(page, "a");
    await page.keyboard.press("ControlOrMeta+z");
    await page.keyboard.press("ControlOrMeta+Shift+z");
    expect(
      await page.evaluate(() => window.__EMBED__.a?.nodes.all.length)
    ).toBe(1);
  }
);

test(
  "host chrome picks the brush, sizes it, paints, and undoes in its own editor",
  { tag: ["@embed"] },
  async ({ page }) => {
    await mountEditors(page);
    await addArtboardInView(page, "a");
    const hostA = page.locator('[data-host-editor="a"]');

    await hostA.getByRole("button", { name: "Brush" }).click();
    await hostA.getByRole("slider", { name: "Size" }).fill("120");
    expect(await readBrushSizes(page)).toEqual({ a: 120, b: 24 });

    await dragOnCanvas(page, "a");
    expect(await readEditors(page)).toEqual({
      a: { focused: true, nodes: 2 },
      b: { focused: false, nodes: 0 },
    });

    await hostA.getByRole("button", { name: "Undo" }).click();
    expect(await readEditors(page)).toEqual({
      a: { focused: true, nodes: 1 },
      b: { focused: false, nodes: 0 },
    });

    await hostA.getByRole("complementary", { name: "Host panel" }).click();
    await page.keyboard.press("t");
    expect(await readActiveTools(page)).toEqual({ a: "text", b: "pointer" });
  }
);

test(
  "dragging a host opacity slider is one undo step in that editor",
  { tag: ["@embed"] },
  async ({ page }) => {
    await mountEditors(page);
    const hostB = page.locator('[data-host-editor="b"]');

    await hostB.getByRole("button", { name: "Shape" }).click();
    await dragOnCanvas(page, "b");
    await hostB.getByRole("button", { exact: true, name: "Select" }).click();
    const canvasBox = await page.locator(editorCanvas("b")).boundingBox();
    const outlineBox = await page
      .locator('[data-host-editor="b"] [data-testid="host-selection-outline"]')
      .boundingBox();
    expect(
      outlineBox && canvasBox
        ? [
            Math.round(outlineBox.x - canvasBox.x),
            Math.round(outlineBox.y - canvasBox.y),
            Math.round(outlineBox.width),
            Math.round(outlineBox.height),
          ]
        : null
    ).toEqual([150, 150, 110, 90]);
    const slider = hostB.getByRole("slider", { name: "Opacity" });
    const box = await slider.boundingBox();

    if (!box) {
      throw new Error("opacity slider has no layout box");
    }

    await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2, {
      steps: 10,
    });
    await page.mouse.up();

    const dragged = await readOpacity(page, "b");
    expect(dragged).toBeGreaterThan(0.1);
    expect(dragged).toBeLessThan(0.5);

    await hostB.getByRole("button", { name: "Undo" }).click();
    expect(await readOpacity(page, "b")).toBe(1);
    expect(await readEditors(page)).toEqual({
      a: { focused: false, nodes: 0 },
      b: { focused: true, nodes: 1 },
    });
    expect(await page.evaluate(() => window.__EMBED__.a?.history.canUndo)).toBe(
      false
    );
  }
);

const editorCanvas = (id: "a" | "b") =>
  `[data-host-editor="${id}"] .pp-container`;

const mountEditors = async (page: Page) => {
  if (page.url() === "about:blank") {
    await page.goto("/");
  }

  await page.getByRole("button", { name: "Mount editors" }).click();
  await page.waitForFunction(
    () =>
      window.__EMBED__?.a?.nodes.fonts.bootstrapState === "ready" &&
      window.__EMBED__?.b?.nodes.fonts.bootstrapState === "ready"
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
      nodes: editor.nodes.all.length,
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

const readBrushSizes = (page: Page) =>
  page.evaluate(() => ({
    a: window.__EMBED__.a?.tools.getBrushSettings("brush")?.size,
    b: window.__EMBED__.b?.tools.getBrushSettings("brush")?.size,
  }));

const readActiveTools = (page: Page) =>
  page.evaluate(() => ({
    a: window.__EMBED__.a?.tools.active,
    b: window.__EMBED__.b?.tools.active,
  }));

const readOpacity = (page: Page, id: "a" | "b") =>
  page.evaluate((editorId) => {
    const editor = window.__EMBED__[editorId];
    return editor?.nodes.get(editor.selection.ids[0])?.opacity;
  }, id);

// Fixture: brushes paint into an artboard, so give A one under the canvas.
const addArtboardInView = (page: Page, id: "a" | "b") =>
  page.evaluate((editorId) => {
    const editor = window.__EMBED__[editorId];
    const center = editor?.viewport.getCenter() ?? { x: 0, y: 0 };
    const nodeId = editor?.nodes.addArtboard({
      x: center.x - 2000,
      y: center.y - 2000,
    });

    editor?.selection.select(nodeId);
  }, id);
