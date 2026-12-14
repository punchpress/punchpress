import { expect, type Page, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor } from "./helpers/editor";

const TEXT_ID = "panel-text";
const ADD_BUTTON_NAME = /^Add (fill|stroke|effect)$/;
const ARCH_WARP = { bend: 0.3, kind: "arch" };

// A text node with every stacked section open: fill, stroke, effect, warp.
const loadTallSelection = (page: Page, warp: object = ARCH_WARP) => {
  const contents = createPunchFileFromNodes([
    {
      appearance: {
        fills: [
          {
            enabled: true,
            id: "fill-1",
            opacity: 1,
            paint: { color: "#000000", kind: "solid" as const },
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
      fontSize: 120,
      id: TEXT_ID,
      opacity: 1,
      parentId: "root",
      text: "PANEL",
      tracking: 0,
      transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 380, y: 260 },
      type: "text",
      visible: true,
      warp,
    } as never,
  ]);
  return page.evaluate(
    ([nodeId, nextContents]) => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.loadDocument(nextContents);
      editor?.setSelectedNodes([nodeId]);
      editor?.appearance.addStroke();
      editor?.appearance.effects.add("drop-shadow");
    },
    [TEXT_ID, contents] as const
  );
};

const getPanel = (page: Page) => page.locator("[data-properties-panel]");

// Right edges of every control in the inspector against its card's content
// box (the card minus its border and padding).
const measureControlOverflow = (page: Page) => {
  return getPanel(page).evaluate((panel) => {
    const controls = panel.querySelectorAll(
      "button, input, [role='slider'], [data-slot='select-trigger']"
    );

    return [...controls]
      .map((control) => {
        const card = control.closest("[data-properties-panel] > *");
        const style = card ? getComputedStyle(card) : null;
        const contentRight = card
          ? card.getBoundingClientRect().right -
            Number.parseFloat(style?.borderRightWidth ?? "0") -
            Number.parseFloat(style?.paddingRight ?? "0")
          : panel.getBoundingClientRect().right;

        return {
          label:
            control.getAttribute("aria-label") ??
            control.textContent?.trim() ??
            control.tagName,
          overflow: control.getBoundingClientRect().right - contentRight,
        };
      })
      .filter((entry) => entry.overflow > 0.5);
  });
};

// Groups each card's value controls into visual rows and reports each row's
// right edge against the card's content box. Every row of value controls
// must end exactly at the content edge: nothing short, nothing past it.
const measureRowRightEdges = (page: Page) => {
  return getPanel(page).evaluate((panel) => {
    const controls = panel.querySelectorAll(
      "[data-slot='select-trigger'], [data-slot='scrub-slider'], [data-slot='input-control'], [data-slot='color-picker-trigger'], [data-slot='icon-segmented-control'], button:not(h3 button, [data-slot='icon-segmented-control-item'])"
    );
    const rows = new Map<string, { contentRight: number; right: number }>();

    for (const control of controls) {
      const card = control.closest("[data-properties-panel] > *");

      if (!card) {
        continue;
      }

      const style = getComputedStyle(card);
      const contentRight =
        card.getBoundingClientRect().right -
        Number.parseFloat(style.borderRightWidth) -
        Number.parseFloat(style.paddingRight);
      const box = control.getBoundingClientRect();
      const key = String(Math.round(box.top + box.height / 2));
      const row = rows.get(key);

      rows.set(key, {
        contentRight,
        right: Math.max(row?.right ?? 0, box.right),
      });
    }

    return [...rows.entries()]
      .map(([top, row]) => ({
        offset: Math.round(row.right - row.contentRight),
        top: Number(top),
      }))
      .filter((row) => Math.abs(row.offset) > 0.5);
  });
};

test(
  "every control stays inside the panel's right edge",
  { tag: ["@appearance"] },
  async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await gotoEditor(page);
    await loadTallSelection(page);

    await expect(
      page.getByRole("button", { name: "Stroke settings" })
    ).toBeVisible();
    expect(await measureControlOverflow(page)).toEqual([]);
  }
);

test(
  "section add buttons center their icon",
  { tag: ["@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadTallSelection(page);

    const offsets = await page
      .getByRole("button", { name: ADD_BUTTON_NAME })
      .evaluateAll((buttons) => {
        return buttons.map((button) => {
          const box = button.getBoundingClientRect();
          const icon = button.querySelector("svg")?.getBoundingClientRect();

          return icon
            ? [
                Math.abs(icon.x + icon.width / 2 - (box.x + box.width / 2)),
                Math.abs(icon.y + icon.height / 2 - (box.y + box.height / 2)),
              ]
            : null;
        });
      });

    expect(offsets).toHaveLength(3);
    for (const offset of offsets) {
      expect(offset?.[0]).toBeLessThanOrEqual(0.5);
      expect(offset?.[1]).toBeLessThanOrEqual(0.5);
    }
  }
);

test(
  "a tall panel scrolls inside the window",
  { tag: ["@appearance"] },
  async ({ page }) => {
    await page.setViewportSize({ height: 420, width: 1280 });
    await gotoEditor(page);
    await loadTallSelection(page);

    const body = getPanel(page);
    // Whatever control closes the inspector for this selection.
    const lastControl = body.getByRole("button").last();

    await expect(lastControl).toBeAttached();

    const panelBottom = await body.evaluate((element) => {
      return element.getBoundingClientRect().bottom;
    });
    const overflows = await body.evaluate((element) => {
      return element.scrollHeight > element.clientHeight;
    });

    expect(panelBottom).toBeLessThanOrEqual(420);
    expect(overflows).toBe(true);
    await expect(lastControl).not.toBeInViewport();

    await body.hover();
    await page.mouse.wheel(0, 4000);
    await expect(lastControl).toBeInViewport();
  }
);

test(
  "rows share one right edge and the panel stays above the tool dock",
  { tag: ["@appearance"] },
  async ({ page }) => {
    await page.setViewportSize({ height: 640, width: 1280 });
    await gotoEditor(page);
    await loadTallSelection(page);

    const body = getPanel(page);

    await expect(body.getByRole("slider", { name: "Bend" })).toBeAttached();
    expect(await measureRowRightEdges(page)).toEqual([]);

    const bottom = await body.evaluate((element) => {
      return element.getBoundingClientRect().bottom;
    });

    const dockTop = await page
      .locator(".canvas-bottom-toolbar")
      .evaluate((element) => element.getBoundingClientRect().top);

    expect(bottom).toBeLessThan(dockTop);

    // The last control in the panel is fully reachable by scrolling.
    await body.hover();
    await page.mouse.wheel(0, 4000);
    await expect(body.getByRole("button").last()).toBeInViewport({ ratio: 1 });
  }
);

test(
  "warp type icons stay legible inside their segments",
  { tag: ["@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadTallSelection(page);

    const sizes = await getPanel(page)
      .locator("[data-slot='icon-segmented-control-item']")
      .evaluateAll((items) => {
        return items.map((item) => {
          const icon = item.querySelector("svg")?.getBoundingClientRect();

          return {
            icon: icon?.width ?? 0,
            item: item.getBoundingClientRect().height,
          };
        });
      });

    expect(sizes).toHaveLength(4);
    for (const { icon, item } of sizes) {
      expect(icon).toBeGreaterThanOrEqual(20);
      expect(icon).toBeLessThan(item);
    }
  }
);

test(
  "stroke settings open beside the panel and edit the stroke",
  { tag: ["@appearance"] },
  async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await gotoEditor(page);
    await loadTallSelection(page);

    // Settings live in the popover, not inline.
    await expect(
      page.getByRole("combobox", { name: "Stroke join" })
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Stroke settings" }).click();

    const align = page.getByRole("combobox", { name: "Stroke alignment" });

    await expect(align).toBeVisible();

    const [popupRight, panelLeft] = await Promise.all([
      align.evaluate((element) => {
        return (
          element
            .closest("[data-slot='popover-popup']")
            ?.getBoundingClientRect().right ?? Number.POSITIVE_INFINITY
        );
      }),
      getPanel(page).evaluate(
        (element) => element.getBoundingClientRect().left
      ),
    ]);

    expect(popupRight).toBeLessThanOrEqual(panelLeft);

    await align.click();
    await page.getByRole("option", { name: "Inside" }).click();
    // Picking an option must not reach the canvas: a deselect there remounts
    // the row and closes its settings.
    await expect(page.getByRole("dialog", { name: "Stroke" })).toBeVisible();
    await expect
      .poll(() => {
        return page.evaluate((nodeId) => {
          const editor = window.__PUNCHPRESS_EDITOR__;

          return [
            editor?.getNode(nodeId)?.appearance?.strokes[0]?.align,
            editor?.selectedNodeIds,
          ];
        }, TEXT_ID);
      })
      .toEqual(["inside", [TEXT_ID]]);

    // Pressing the popup's own chrome keeps the selection and the popup.
    const dialog = page.getByRole("dialog", { name: "Stroke" });

    await dialog.getByText("Stroke", { exact: true }).click();
    await expect(dialog).toBeVisible();
    expect(
      await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.selectedNodeIds)
    ).toEqual([TEXT_ID]);
  }
);

test(
  "section headers collapse their rows",
  { tag: ["@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadTallSelection(page);

    const fills = page.getByTestId("appearance-fills");

    await expect(fills.getByTestId("appearance-fills-item")).toHaveCount(1);
    await fills.getByRole("button", { exact: true, name: "Fill" }).click();
    await expect(fills.getByTestId("appearance-fills-item")).toHaveCount(0);
    await expect(fills.getByRole("button", { name: "Add fill" })).toBeVisible();
  }
);

test(
  "paired values truncate before their inline labels",
  { tag: ["@appearance"] },
  async ({ page }) => {
    // The narrowest panel: 240px below the lg breakpoint.
    await page.setViewportSize({ height: 800, width: 1000 });
    await gotoEditor(page);
    await loadTallSelection(page, {
      amplitude: 1_234_567,
      cycles: 2.5,
      kind: "wave",
    });

    const overlaps = await getPanel(page)
      .locator("[data-slot='field-row']:has(> label)")
      .evaluateAll((rows) => {
        return rows.flatMap((row) => {
          const label = row.querySelector(":scope > label");
          const value = row.querySelector(
            "[data-slot='scrub-slider'] .truncate"
          );

          if (!(label && value)) {
            return [];
          }

          const gap =
            value.getBoundingClientRect().left -
            label.getBoundingClientRect().right;

          return gap < 0 ? [{ gap, label: label.textContent }] : [];
        });
      });

    await expect(page.getByRole("slider", { name: "Amplitude" })).toBeVisible();
    expect(overlaps).toEqual([]);
  }
);

test(
  "numeric fields use tabular figures",
  { tag: ["@appearance"] },
  async ({ page }) => {
    await gotoEditor(page);
    const fontArtboardDocument = createPunchFileFromNodes([
      {
        background: "#ffffff",
        height: 260,
        id: "font-artboard",
        locked: false,
        name: "Artboard",
        opacity: 1,
        parentId: "root",
        transform: { rotation: 0, scaleX: 1, scaleY: 1, x: 220, y: 160 },
        type: "artboard",
        visible: true,
        width: 340,
      },
    ]);
    await page.evaluate((contents) => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      editor?.loadDocument(contents);
      editor?.setSelectedNodes(["font-artboard"]);
    }, fontArtboardDocument);

    // Frame W/H are field Inputs; scrub sliders cover the other numeric fields.
    const inputs = getPanel(page).locator("input[inputmode='decimal']");

    await expect(inputs).toHaveCount(2);
    expect(
      await inputs.evaluateAll((elements) => {
        return elements.map((element) => {
          return getComputedStyle(element).fontVariantNumeric;
        });
      })
    ).toEqual(["tabular-nums", "tabular-nums"]);
  }
);
