import { expect, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  getDebugDump,
  getSelectionSnapshot,
  gotoEditor,
  loadDocument,
  resetViewport,
  setViewport,
  getSelectionBoxRect,
} from "./helpers/editor";

const ARTBOARD_NODES = [
  {
    background: "#ffffff",
    height: 260,
    id: "artboard-1",
    locked: false,
    name: "Artboard 1",
    parentId: "root",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 220,
      y: 160,
    },
    type: "artboard",
    visible: true,
    width: 340,
  },
  {
    cornerRadius: 0,
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fill-1",
          opacity: 1,
          paint: { color: "#3366ff", kind: "solid" },
        },
      ],
      strokes: [],
    },
    height: 70,
    id: "shape-1",
    parentId: "artboard-1",
    shape: "polygon",
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 330,
      y: 260,
    },
    type: "shape",
    visible: true,
    width: 90,
  },
];

const ARTBOARD_DOCUMENT = createPunchFileFromNodes(ARTBOARD_NODES as never);

const getNode = async (page, nodeId) => {
  const dump = await getDebugDump(page);
  return dump?.nodes?.find((node) => node.id === nodeId) || null;
};

const getElementRect = (page, selector) => {
  return page.evaluate((targetSelector) => {
    const element = document.querySelector(targetSelector);
    const rect = element?.getBoundingClientRect?.();

    if (!rect) {
      return null;
    }

    return {
      height: rect.height,
      width: rect.width,
      x: rect.x,
      y: rect.y,
    };
  }, selector);
};

test(
  "Option Shift on a selected artboard label duplicates along either axis",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, ARTBOARD_DOCUMENT);
    await resetViewport(page);
    await setViewport(page, { x: -320, y: -80, zoom: 1 });
    const label = page.locator('button.canvas-node[data-node-id="artboard-1"]');
    await label.click();
    const box = await label.boundingBox();
    if (!box) throw new Error("Missing artboard label bounds");
    const x = box.x + box.width / 2;
    const y = box.y + 12;
    await page.mouse.move(x, y);
    await page.keyboard.down("Alt");
    await page.keyboard.down("Shift");
    await page.mouse.down();
    await page.mouse.move(x + 100, y + 20);
    const copy = page.locator(
      '[data-artboard-body]:not([data-artboard-body="artboard-1"])'
    );
    await expect(copy).toBeVisible();
    const original = page.locator('[data-artboard-body="artboard-1"]');
    const start = await original.boundingBox();
    if (!start) throw new Error("Missing artboard bounds");
    await expect
      .poll(() => copy.boundingBox())
      .toMatchObject({ x: start.x + 100, y: start.y });
    await page.mouse.move(x + 20, y + 150);
    await page.mouse.up();
    await page.keyboard.up("Shift");
    await page.keyboard.up("Alt");
    await expect
      .poll(() => copy.boundingBox())
      .toMatchObject({ x: start.x, y: start.y + 150 });
    expect(await original.boundingBox()).toEqual(start);
  }
);

test(
  "artboard labels drag the artboard and the body allows marquee selection",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, ARTBOARD_DOCUMENT);
    await resetViewport(page);
    await setViewport(page, { x: -320, y: -80, zoom: 1 });

    const label = page.locator('button.canvas-node[data-node-id="artboard-1"]');
    await expect(label).toBeVisible();
    await expect(label).toContainText("Artboard 1");
    await expect(label).toContainText("340 x 260px");

    await label.click();

    await expect
      .poll(async () => {
        return (await getSelectionSnapshot(page)).selectedNodeId;
      })
      .toBe("artboard-1");

    const labelBox = await label.boundingBox();

    if (!labelBox) {
      throw new Error("Missing artboard label bounds");
    }

    await page.mouse.move(labelBox.x + labelBox.width / 2, labelBox.y + 12);
    await page.mouse.down();
    await page.mouse.move(
      labelBox.x + labelBox.width / 2 + 42,
      labelBox.y + 42,
      {
        steps: 12,
      }
    );
    await page.mouse.up();

    await expect
      .poll(async () => {
        const artboard = await getNode(page, "artboard-1");
        const shape = await getNode(page, "shape-1");

        return {
          artboardX: artboard?.transform?.x ?? null,
          artboardY: artboard?.transform?.y ?? null,
          selectedNodeId: (await getSelectionSnapshot(page)).selectedNodeId,
          shapeX: shape?.transform?.x ?? null,
          shapeY: shape?.transform?.y ?? null,
        };
      })
      .toEqual({
        artboardX: 262,
        artboardY: 190,
        selectedNodeId: "artboard-1",
        shapeX: 372,
        shapeY: 290,
      });

    const body = page.locator('[data-artboard-body="artboard-1"]');
    await expect(body).toBeVisible();

    const bodyBox = await body.boundingBox();

    if (!bodyBox) {
      throw new Error("Missing artboard body bounds");
    }

    await page.mouse.move(bodyBox.x + 12, bodyBox.y + 12);
    await page.mouse.down();
    await page.mouse.move(bodyBox.x + 190, bodyBox.y + 165, { steps: 12 });
    await page.mouse.up();

    await expect
      .poll(async () => {
        return (await getSelectionSnapshot(page)).selectedNodeIds;
      })
      .toEqual(["shape-1"]);
  }
);

test(
  "artboard selection outline follows label drag preview",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, ARTBOARD_DOCUMENT);
    await resetViewport(page);
    await setViewport(page, { x: -320, y: -80, zoom: 1 });

    const label = page.locator('button.canvas-node[data-node-id="artboard-1"]');
    await expect(label).toBeVisible();
    await label.click();

    await expect
      .poll(async () => {
        return (await getSelectionSnapshot(page)).selectedNodeId;
      })
      .toBe("artboard-1");

    const labelBox = await label.boundingBox();

    if (!labelBox) {
      throw new Error("Missing artboard label bounds");
    }

    const beforeBodyRect = await getElementRect(
      page,
      '[data-artboard-body="artboard-1"]'
    );
    const beforeChildRect = await getElementRect(
      page,
      '[data-node-id="shape-1"]'
    );

    if (!(beforeBodyRect && beforeChildRect)) {
      throw new Error("Missing artboard preview bounds");
    }

    const childOffsetX = Math.round(beforeChildRect.x - beforeBodyRect.x);

    await page.mouse.move(labelBox.x + labelBox.width / 2, labelBox.y + 12);
    await page.mouse.down();
    await page.mouse.move(
      labelBox.x + labelBox.width / 2 + 48,
      labelBox.y + 44,
      {
        steps: 12,
      }
    );

    try {
      await expect
        .poll(async () => {
          const bodyRect = await getElementRect(
            page,
            '[data-artboard-body="artboard-1"]'
          );
          const outlineRect = await getElementRect(
            page,
            ".canvas-single-selection"
          );
          const childRect = await getElementRect(
            page,
            '[data-node-id="shape-1"]'
          );

          if (!(bodyRect && outlineRect && childRect)) {
            return null;
          }

          return {
            childOffsetX: Math.round(childRect.x - bodyRect.x),
            outlineHeight: Math.round(outlineRect.height),
            outlineOffsetX: Math.round(outlineRect.x - bodyRect.x),
            outlineOffsetY: Math.round(outlineRect.y - bodyRect.y),
            outlineWidth: Math.round(outlineRect.width),
          };
        })
        .toEqual({
          childOffsetX,
          outlineHeight: 260,
          outlineOffsetX: 0,
          outlineOffsetY: 0,
          outlineWidth: 340,
        });
    } finally {
      await page.mouse.up();
    }
  }
);

test(
  "shift-click on an artboard label or empty body adds it to the selection",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        ...ARTBOARD_NODES,
        {
          cornerRadius: 0,
          appearance: {
            fills: [
              {
                enabled: true,
                id: "fill-1",
                opacity: 1,
                paint: { color: "#ef4444", kind: "solid" },
              },
            ],
            strokes: [],
          },
          height: 80,
          id: "shape-2",
          parentId: "root",
          shape: "polygon",
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 680,
            y: 180,
          },
          type: "shape",
          visible: true,
          width: 80,
        },
      ] as never)
    );
    await resetViewport(page);
    await setViewport(page, { x: -320, y: -80, zoom: 1 });

    const rootShape = page.locator('[data-node-id="shape-2"]');
    const label = page.locator('button.canvas-node[data-node-id="artboard-1"]');
    const body = page.locator('[data-artboard-body="artboard-1"]');

    await rootShape.click();
    await page.keyboard.down("Shift");
    await label.click();
    await page.keyboard.up("Shift");

    await expect
      .poll(async () => {
        return [...(await getSelectionSnapshot(page)).selectedNodeIds].sort();
      })
      .toEqual(["artboard-1", "shape-2"]);

    await page.keyboard.press("Escape");
    await rootShape.click();

    await expect
      .poll(async () => {
        return (await getSelectionSnapshot(page)).selectedNodeIds;
      })
      .toEqual(["shape-2"]);

    const bodyBox = await body.boundingBox();

    if (!bodyBox) {
      throw new Error("Missing artboard body bounds");
    }

    await page.keyboard.down("Shift");
    await page.mouse.click(bodyBox.x + bodyBox.width - 20, bodyBox.y + 20);
    await page.keyboard.up("Shift");

    await expect
      .poll(async () => {
        return [...(await getSelectionSnapshot(page)).selectedNodeIds].sort();
      })
      .toEqual(["artboard-1", "shape-2"]);
  }
);

test(
  "toolbar-created artboards use the production default and fit between the panels",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);

    await page
      .locator("[data-slot='rail'][aria-label='Tools']")
      .getByRole("button", { name: "Add artboard" })
      .click();

    await expect
      .poll(async () => {
        const dump = await getDebugDump(page);
        const artboard = dump?.nodes?.find((node) => node.type === "artboard");

        if (!artboard) {
          return null;
        }

        return {
          height: artboard.frame?.bounds?.height ?? null,
          selected: dump.selection.primaryId === artboard.id,
          type: artboard.type,
          width: artboard.frame?.bounds?.width ?? null,
        };
      })
      .toEqual({
        height: 5400,
        selected: true,
        type: "artboard",
        width: 4500,
      });

    const getGaps = async () => {
      const artboard = await getSelectionBoxRect(page);
      const [titleBar, dock, layers, inspector] = await Promise.all(
        [
          "[data-titlebar]",
          ".studio-dock",
          'aside[data-side="left"]',
          'aside[data-side="right"]',
        ].map((selector) => page.locator(selector).boundingBox())
      );
      if (!(artboard && titleBar && dock && layers && inspector)) {
        throw new Error("Missing the artboard or a panel around it");
      }

      return {
        bottom: dock.y - (artboard.y + artboard.height),
        left: artboard.x - (layers.x + layers.width),
        right: inspector.x - (artboard.x + artboard.width),
        top: artboard.y - (titleBar.y + titleBar.height),
      };
    };

    await expect(async () => {
      const gaps = await getGaps();
      expect(Math.min(...Object.values(gaps))).toBeGreaterThan(0);
      expect(Math.abs(gaps.left - gaps.right)).toBeLessThan(2);
      expect(Math.max(gaps.top, gaps.bottom)).toBeLessThan(100);
    }).toPass({ timeout: 5000 });
  }
);

test(
  "toolbar-created artboards do not auto-fit after content exists",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          cornerRadius: 0,
          appearance: {
            fills: [
              {
                enabled: true,
                id: "fill-1",
                opacity: 1,
                paint: { color: "#3366ff", kind: "solid" },
              },
            ],
            strokes: [],
          },
          height: 200,
          id: "existing-shape",
          parentId: "root",
          shape: "polygon",
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 400,
            y: 300,
          },
          type: "shape",
          visible: true,
          width: 300,
        },
      ] as never)
    );
    await resetViewport(page);

    await page
      .locator("[data-slot='rail'][aria-label='Tools']")
      .getByRole("button", { name: "Add artboard" })
      .click();

    await expect
      .poll(async () => {
        return (await getDebugDump(page))?.viewport?.zoom ?? null;
      })
      .toBe(1);
  }
);

test(
  "artboard children stay clipped while drag preview crosses the artboard edge",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, ARTBOARD_DOCUMENT);
    await resetViewport(page);

    const shape = page.locator('[data-node-id="shape-1"]');
    await expect(shape).toBeVisible();

    const shapeBox = await shape.boundingBox();

    if (!shapeBox) {
      throw new Error("Missing shape bounds");
    }

    // The artboard clips its layer once; the shape moves beneath that
    // stationary clip box instead of carrying its own clip.
    const readClipBox = () => {
      return shape.evaluate((element) => {
        const rect = element
          .closest("[data-render-clip]")
          ?.getBoundingClientRect();

        return rect ? [rect.x, rect.y, rect.width, rect.height] : null;
      });
    };
    const clipBefore = await readClipBox();

    expect(clipBefore).not.toBeNull();

    await page.mouse.move(
      shapeBox.x + shapeBox.width / 2,
      shapeBox.y + shapeBox.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(shapeBox.x - 180, shapeBox.y + shapeBox.height / 2, {
      steps: 12,
    });

    try {
      await expect
        .poll(async () => (await shape.boundingBox())?.x ?? shapeBox.x)
        .toBeLessThan(shapeBox.x - 100);
      expect(await readClipBox()).toEqual(clipBefore);
    } finally {
      await page.mouse.up();
    }
  }
);

test(
  "rotated artboard children are not selectable outside the artboard edge",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          background: "#ffffff",
          height: 260,
          id: "artboard-1",
          locked: false,
          name: "Artboard 1",
          parentId: "root",
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 220,
            y: 160,
          },
          type: "artboard",
          visible: true,
          width: 340,
        },
        {
          closed: true,
          appearance: {
            fills: [
              {
                enabled: true,
                id: "fill-1",
                opacity: 1,
                paint: { color: "#ef4444", kind: "solid" },
              },
            ],
            strokes: [],
          },
          fillRule: "nonzero",
          id: "path-1",
          parentId: "artboard-1",
          segments: [
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: -70, y: -20 },
              pointType: "corner",
            },
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: 70, y: -20 },
              pointType: "corner",
            },
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: 70, y: 20 },
              pointType: "corner",
            },
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: -70, y: 20 },
              pointType: "corner",
            },
          ],
          transform: {
            rotation: 45,
            scaleX: 1,
            scaleY: 1,
            x: 540,
            y: 300,
          },
          type: "path",
          visible: true,
        },
      ] as never)
    );
    await resetViewport(page);

    const body = page.locator('[data-artboard-body="artboard-1"]');
    await expect(body).toBeVisible();

    const bodyBox = await body.boundingBox();

    if (!bodyBox) {
      throw new Error("Missing artboard body bounds");
    }

    await page.mouse.click(bodyBox.x + bodyBox.width + 7, bodyBox.y + 140);

    await expect
      .poll(async () => {
        return (await getSelectionSnapshot(page)).selectedNodeIds;
      })
      .toEqual([]);
  }
);

test(
  "text tool click inside an artboard creates selected artboard content",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, ARTBOARD_DOCUMENT);
    await resetViewport(page);

    const body = page.locator('[data-artboard-body="artboard-1"]');
    await expect(body).toBeVisible();

    const bodyBox = await body.boundingBox();

    if (!bodyBox) {
      throw new Error("Missing artboard body bounds");
    }

    await page.getByRole("button", { name: "Text (T)" }).click();
    await page.mouse.click(bodyBox.x + bodyBox.width / 2, bodyBox.y + 70);

    await expect
      .poll(async () => {
        const dump = await getDebugDump(page);
        const textNode =
          dump?.nodes?.find((node) => node.type === "text") || null;
        const textNodeId = textNode?.id || null;

        return {
          editingText: Boolean(
            textNodeId && dump?.editing?.nodeId === textNodeId
          ),
          parentId: textNode?.parentId || null,
          selectedText: Boolean(
            textNodeId && dump?.selection?.primaryId === textNodeId
          ),
          textNodeExists: Boolean(textNodeId),
        };
      })
      .toEqual({
        editingText: true,
        parentId: "artboard-1",
        selectedText: true,
        textNodeExists: true,
      });
  }
);

test(
  "artboard labels keep a readable screen size when zoomed out",
  { tag: ["@workspace", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(page, ARTBOARD_DOCUMENT);
    await resetViewport(page);

    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;
      const viewer = editor?.viewerRef;

      viewer?.setTo?.({
        x: 0,
        y: 0,
        zoom: 0.12,
      });
      editor?.viewport.setZoom?.(0.12);
      editor?.onViewportChange?.();
    });

    const label = page.locator('button.canvas-node[data-node-id="artboard-1"]');
    await expect(label).toBeVisible();

    await expect
      .poll(async () => {
        const box = await label.boundingBox();

        return box ? Math.round(box.height) : null;
      })
      .toBe(24);
  }
);
