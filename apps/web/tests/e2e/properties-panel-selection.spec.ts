import { expect, type Locator, test } from "@playwright/test";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import {
  getStateSnapshot,
  gotoEditor,
  loadDocument,
  loadDocumentFixture,
} from "./helpers/editor";
import { openLayerSettings } from "./helpers/layer-settings";

const GROUP_SELECTED_TEXT = /Group selected/i;
const LAYERS_SELECTED_TEXT = /layers selected/i;
const MAX_VALUE_TEXT_REGEX = /Max$/;
const MAX_TEXT_PREFIX_REGEX = /^Max/;

const selectNodes = (page, nodeIds) => {
  return page.evaluate((nextNodeIds) => {
    window.__PUNCHPRESS_EDITOR__?.selection.set(nextNodeIds);
  }, nodeIds);
};

const getSection = (page, title) => {
  return page.locator("section").filter({
    has: page.getByRole("heading", {
      exact: true,
      name: title,
    }),
  });
};

const getFillSection = (page) => getSection(page, "Fill");
const getSelectionColorsSection = (page) =>
  getSection(page, "Selection colors");
const getStrokeSection = (page) => getSection(page, "Stroke");
const dragSliderToRightEdge = async (page, slider, steps = 12) => {
  const sliderBox = await slider.boundingBox();

  expect(sliderBox).not.toBeNull();

  if (!sliderBox) {
    return;
  }

  const y = sliderBox.y + sliderBox.height / 2;
  const startX = sliderBox.x + sliderBox.width * 0.04;
  const endX = sliderBox.x + sliderBox.width * 0.96;

  await page.mouse.move(startX, y);
  await page.mouse.down();
  await page.mouse.move(endX, y, { steps });
  await page.mouse.up();
};

const loadVectorStrokeStyleDocument = (page) => {
  return loadDocument(
    page,
    createPunchFileFromNodes([
      {
        closed: false,
        appearance: {
          fills: [],
          strokes: [
            {
              enabled: true,
              id: "stroke-1",
              opacity: 1,
              paint: { color: "#000000", kind: "solid" },
              align: "center",
              cap: "round",
              join: "round",
              miterLimit: 4,
              width: 12,
            },
          ],
        },
        fillRule: "nonzero",
        id: "vector-node",
        parentId: "root",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -120, y: -40 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 0, y: 80 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 120, y: -40 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 320,
          y: 240,
        },
        type: "path",
        visible: true,
      },
    ] as never)
  );
};

const createMiterPath = (id, strokeMiterLimit, x) => ({
  appearance: {
    fills: [
      {
        enabled: true,
        id: "fill-1",
        opacity: 1,
        paint: { color: "#ffffff", kind: "solid" as const },
      },
    ],
    strokes: [
      {
        align: "center" as const,
        cap: "butt" as const,
        enabled: true,
        id: "stroke-1",
        join: "miter" as const,
        miterLimit: strokeMiterLimit,
        opacity: 1,
        paint: { color: "#000000", kind: "solid" as const },
        width: 12,
      },
    ],
  },
  closed: true,
  fillRule: "nonzero",
  id,
  parentId: "root",
  segments: [
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: -80, y: -60 },
      pointType: "corner",
    },
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: 80, y: -60 },
      pointType: "corner",
    },
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: 80, y: 60 },
      pointType: "corner",
    },
    {
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
      point: { x: -80, y: 60 },
      pointType: "corner",
    },
  ],
  transform: {
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    x,
    y: 240,
  },
  type: "path",
  visible: true,
});

const loadMixedMiterDocument = (page) => {
  return loadDocument(
    page,
    createPunchFileFromNodes([
      createMiterPath("miter-path-one", 4, 220),
      createMiterPath("miter-path-two", 8, 460),
    ] as never)
  );
};

const loadIrregularVectorCornerDocument = (page) => {
  return loadDocument(
    page,
    createPunchFileFromNodes([
      {
        closed: true,
        appearance: {
          fills: [
            {
              enabled: true,
              id: "fill-1",
              opacity: 1,
              paint: { color: "#ffffff", kind: "solid" },
            },
          ],
          strokes: [
            {
              enabled: true,
              id: "stroke-1",
              opacity: 1,
              paint: { color: "#000000", kind: "solid" },
              align: "center",
              cap: "butt",
              join: "miter",
              miterLimit: 4,
              width: 12,
            },
          ],
        },
        fillRule: "nonzero",
        id: "irregular-vector-node",
        parentId: "root",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -50, y: -10 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 10, y: -45 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 95, y: -5 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 75, y: 70 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -20, y: 85 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 320,
          y: 220,
        },
        type: "path",
        visible: true,
      },
    ] as never)
  );
};

const loadClosedVectorCornerDocument = (page) => {
  return loadDocument(
    page,
    createPunchFileFromNodes([
      {
        closed: true,
        appearance: {
          fills: [
            {
              enabled: true,
              id: "fill-1",
              opacity: 1,
              paint: { color: "#ffffff", kind: "solid" },
            },
          ],
          strokes: [
            {
              enabled: true,
              id: "stroke-1",
              opacity: 1,
              paint: { color: "#000000", kind: "solid" },
              align: "center",
              cap: "butt",
              join: "miter",
              miterLimit: 4,
              width: 12,
            },
          ],
        },
        fillRule: "nonzero",
        id: "closed-vector-node",
        parentId: "root",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -120, y: -90 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 120, y: -90 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 120, y: 90 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -120, y: 90 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 320,
          y: 220,
        },
        type: "path",
        visible: true,
      },
    ] as never)
  );
};

const loadArtboardPropertiesDocument = (page) => {
  return loadDocument(
    page,
    createPunchFileFromNodes([
      {
        background: "#ffffff",
        height: 260,
        id: "artboard-node",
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
    ] as never)
  );
};

const loadVectorSelectionColorsDocument = (page) => {
  return loadDocument(
    page,
    createPunchFileFromNodes([
      {
        id: "vector-container",
        name: "Vector",
        parentId: "root",
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 0,
          y: 0,
        },
        type: "vector",
        visible: true,
      },
      {
        closed: true,
        appearance: {
          fills: [
            {
              enabled: true,
              id: "fill-1",
              opacity: 1,
              paint: { color: "#f63f3f", kind: "solid" },
            },
          ],
          strokes: [
            {
              enabled: true,
              id: "stroke-1",
              opacity: 1,
              paint: { color: "#000000", kind: "solid" },
              align: "center",
              cap: "butt",
              join: "miter",
              miterLimit: 4,
              width: 12,
            },
          ],
        },
        fillRule: "nonzero",
        id: "vector-path-1",
        parentId: "vector-container",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -120, y: -90 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 120, y: -90 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 120, y: 90 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -120, y: 90 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 260,
          y: 240,
        },
        type: "path",
        visible: true,
      },
      {
        closed: true,
        appearance: {
          fills: [
            {
              enabled: true,
              id: "fill-1",
              opacity: 1,
              paint: { color: "#ffffff", kind: "solid" },
            },
          ],
          strokes: [
            {
              enabled: true,
              id: "stroke-1",
              opacity: 1,
              paint: { color: "#f63f3f", kind: "solid" },
              align: "center",
              cap: "butt",
              join: "miter",
              miterLimit: 4,
              width: 12,
            },
          ],
        },
        fillRule: "nonzero",
        id: "vector-path-2",
        parentId: "vector-container",
        segments: [
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -80, y: -40 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 80, y: -40 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: 80, y: 40 },
            pointType: "corner",
          },
          {
            handleIn: { x: 0, y: 0 },
            handleOut: { x: 0, y: 0 },
            point: { x: -80, y: 40 },
            pointType: "corner",
          },
        ],
        transform: {
          rotation: 0,
          scaleX: 1,
          scaleY: 1,
          x: 260,
          y: 240,
        },
        type: "path",
        visible: true,
      },
    ] as never)
  );
};

test(
  "shows shape controls for a single selected shape node",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "properties-panel-selection.svg");
    await selectNodes(page, ["shape-node"]);

    await expect(getSection(page, "Shape")).toBeVisible();
    await expect(getFillSection(page)).toBeVisible();
    await expect(getStrokeSection(page)).toBeVisible();
    await expect(getSection(page, "Text")).toHaveCount(0);
  }
);

test(
  "shows only shared appearance controls for a mixed text and shape selection",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocumentFixture(page, "properties-panel-selection.svg");
    await selectNodes(page, ["text-node", "shape-node"]);

    const fillSection = page.getByTestId("appearance-fills");
    const fillInput = page
      .getByTestId("appearance-fills-item")
      .first()
      .getByLabel("Hex color");
    const useFirstButton = page.getByRole("button", { name: "Use first" });
    const getSelectedAppearances = async () => {
      const state = await getStateSnapshot(page);

      return state.nodes
        .filter((node) => {
          return node.id === "text-node" || node.id === "shape-node";
        })
        .sort((left, right) => left.id.localeCompare(right.id))
        .map((node) => ({
          fills: node.appearance.fills.map((layer) => layer.paint.color),
          id: node.id,
          strokes: node.appearance.strokes.map((layer) => layer.paint.color),
        }));
    };

    // The text and shape stacks differ, so the panel offers only the shared
    // layer opacity and a mixed appearance row.
    await expect(getSection(page, "Shape")).toHaveCount(0);
    await expect(getSection(page, "Text")).toHaveCount(0);
    await expect(
      page.getByRole("slider", { name: "Opacity", exact: true })
    ).toBeVisible();
    await expect(getSection(page, "Appearance")).toBeVisible();
    await expect(useFirstButton).toBeVisible();
    await expect(fillSection).toHaveCount(0);
    await expect(page.getByText(LAYERS_SELECTED_TEXT)).toHaveCount(0);
    await expect(page.getByText(GROUP_SELECTED_TEXT)).toHaveCount(0);

    await useFirstButton.click();

    await expect(fillSection).toBeVisible();
    // "Use first" copies the first selected node's (text) stack to both.
    await expect.poll(getSelectedAppearances).toEqual([
      { fills: ["#ffffff"], id: "shape-node", strokes: ["#000000"] },
      { fills: ["#ffffff"], id: "text-node", strokes: ["#000000"] },
    ]);

    await fillInput.fill("#123456");
    await fillInput.blur();

    await expect.poll(getSelectedAppearances).toEqual([
      { fills: ["#123456"], id: "shape-node", strokes: ["#000000"] },
      { fills: ["#123456"], id: "text-node", strokes: ["#000000"] },
    ]);
  }
);

test(
  "shows and edits frame properties for a selected artboard",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadArtboardPropertiesDocument(page);
    await selectNodes(page, ["artboard-node"]);

    const frameSection = getSection(page, "Frame");
    await expect(frameSection).toBeVisible();

    const inputs = frameSection.getByRole("textbox");
    await expect(inputs.nth(0)).toHaveValue("340");
    await expect(inputs.nth(1)).toHaveValue("260");
    await expect(inputs.nth(2)).toHaveValue("FFFFFF");

    await inputs.nth(0).fill("420");
    await inputs.nth(1).fill("315");
    await inputs.nth(2).fill("#ffcc00");
    // Hex drafts commit on Enter or blur, not per keystroke.
    await inputs.nth(2).press("Enter");

    await expect
      .poll(() => {
        return page.evaluate(() => {
          const node = window.__PUNCHPRESS_EDITOR__?.nodes.get("artboard-node");

          return {
            background: node?.background || null,
            height: node?.height || null,
            width: node?.width || null,
          };
        });
      })
      .toEqual({
        background: "#FFCC00",
        height: 315,
        width: 420,
      });
  }
);

test(
  "keeps frame width stable through blank and invalid numeric drafts",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadArtboardPropertiesDocument(page);
    await selectNodes(page, ["artboard-node"]);

    const widthInput = getSection(page, "Frame").getByRole("textbox").nth(0);
    const getWidth = () =>
      page.evaluate(() => {
        return window.__PUNCHPRESS_EDITOR__?.nodes.get("artboard-node")?.width;
      });

    await expect(widthInput).toHaveValue("340");

    await widthInput.fill("");
    await expect(widthInput).toHaveValue("");
    await expect.poll(getWidth).toBe(340);

    await widthInput.fill("420");
    await expect.poll(getWidth).toBe(420);
    await widthInput.blur();
    await expect(widthInput).toHaveValue("420");
    await expect.poll(getWidth).toBe(420);

    await widthInput.fill("500");
    await expect.poll(getWidth).toBe(500);
    await widthInput.press("Enter");
    await expect(widthInput).toHaveValue("500");
    await expect.poll(getWidth).toBe(500);

    await widthInput.fill("");
    await expect.poll(getWidth).toBe(500);
    await widthInput.press("Escape");
    await expect(widthInput).toHaveValue("500");
    await expect.poll(getWidth).toBe(500);

    await widthInput.fill("-");
    await expect.poll(getWidth).toBe(500);
    await widthInput.press("Enter");
    await expect(widthInput).toHaveValue("500");
    await expect.poll(getWidth).toBe(500);
  }
);

test(
  "does not commit a mixed stroke stack until the mixed row is applied",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadMixedMiterDocument(page);
    await selectNodes(page, ["miter-path-one", "miter-path-two"]);

    const useFirstButton = page.getByRole("button", { name: "Use first" });
    const getMiterLimits = async () => {
      const state = await getStateSnapshot(page);

      return state.nodes
        .filter((node) => {
          return node.id === "miter-path-one" || node.id === "miter-path-two";
        })
        .map((node) => ({
          id: node.id,
          miterLimit: node.appearance.strokes[0]?.miterLimit ?? null,
        }))
        .sort((left, right) => left.id.localeCompare(right.id));
    };

    // Differing miter limits make the stacks mixed: no per-layer stroke
    // controls, and showing or focusing the mixed row commits nothing.
    await expect(useFirstButton).toBeVisible();
    await expect(
      page.getByRole("slider", { name: "Stroke miter limit" })
    ).toHaveCount(0);
    await useFirstButton.focus();
    await useFirstButton.blur();

    await expect.poll(getMiterLimits).toEqual([
      { id: "miter-path-one", miterLimit: 4 },
      { id: "miter-path-two", miterLimit: 8 },
    ]);

    await useFirstButton.click();

    await expect.poll(getMiterLimits).toEqual([
      { id: "miter-path-one", miterLimit: 4 },
      { id: "miter-path-two", miterLimit: 4 },
    ]);
    const settings = await openLayerSettings(page, "Stroke");

    await expect(
      settings.getByRole("slider", { name: "Stroke miter limit" })
    ).toHaveAttribute("aria-valuenow", "4");
  }
);

test(
  "shows bulk path corner controls for a selected standalone path outside path edit mode",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadDocument(
      page,
      createPunchFileFromNodes([
        {
          closed: true,
          appearance: {
            fills: [
              {
                enabled: true,
                id: "fill-1",
                opacity: 1,
                paint: { color: "#ffffff", kind: "solid" },
              },
            ],
            strokes: [
              {
                enabled: true,
                id: "stroke-1",
                opacity: 1,
                paint: { color: "#000000", kind: "solid" },
                align: "center",
                cap: "butt",
                join: "miter",
                miterLimit: 4,
                width: 12,
              },
            ],
          },
          fillRule: "nonzero",
          id: "vector-node",
          parentId: "root",
          segments: [
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: -120, y: -90 },
              pointType: "corner",
            },
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: 120, y: -90 },
              pointType: "corner",
            },
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: 120, y: 90 },
              pointType: "corner",
            },
            {
              handleIn: { x: 0, y: 0 },
              handleOut: { x: 0, y: 0 },
              point: { x: -120, y: 90 },
              pointType: "corner",
            },
          ],
          transform: {
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            x: 320,
            y: 240,
          },
          type: "path",
          visible: true,
        },
      ] as never)
    );
    await selectNodes(page, ["vector-node"]);

    await expect(
      page.getByRole("slider", { name: "Path corner radius" })
    ).toBeVisible();
  }
);

test(
  "shows bulk path corner controls while pen-authoring an open path with eligible corners",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      if (!editor) {
        return false;
      }

      const clickPen = (point: { x: number; y: number }) => {
        const session = editor.tools.dispatchCanvasPointerDown({ point });

        if (!session) {
          throw new Error("Expected pen placement session");
        }

        const completed = session.complete({
          dragDistancePx: 0,
          point,
        });

        if (completed !== true) {
          throw new Error("Expected pen placement to complete");
        }
      };

      editor.tools.setActive("pen");
      clickPen({ x: 220, y: 180 });
      clickPen({ x: 360, y: 180 });
      clickPen({ x: 360, y: 320 });

      return true;
    });

    await expect(
      page.getByRole("slider", { name: "Path corner radius" })
    ).toBeVisible();
  }
);

test(
  "shows selection colors for a selected multi-path vector and applies one swatch across matching fills and strokes",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorSelectionColorsDocument(page);
    await selectNodes(page, ["vector-container"]);

    const selectionColorsSection = getSelectionColorsSection(page);
    const selectionColorInputs = selectionColorsSection.getByLabel("Hex color");
    const redSelectionColorInput = selectionColorInputs.nth(0);

    await expect(selectionColorsSection).toBeVisible();
    await expect(selectionColorInputs).toHaveCount(3);
    await expect(redSelectionColorInput).toHaveValue("F63F3F");

    await redSelectionColorInput.fill("#112233");
    // Hex drafts commit on Enter or blur, not per keystroke.
    await redSelectionColorInput.press("Enter");

    await expect
      .poll(async () => {
        const state = await getStateSnapshot(page);

        return state.nodes
          .filter((node) => {
            return node.id === "vector-path-1" || node.id === "vector-path-2";
          })
          .map((node) => ({
            fill: node.fill,
            id: node.id,
            stroke: node.stroke,
          }))
          .sort((left, right) => left.id.localeCompare(right.id));
      })
      .toEqual([
        {
          fill: "#112233",
          id: "vector-path-1",
          stroke: "#000000",
        },
        {
          fill: "#ffffff",
          id: "vector-path-2",
          stroke: "#112233",
        },
      ]);
  }
);

test(
  "keeps selection color picker open while dragging the color area",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorSelectionColorsDocument(page);
    await selectNodes(page, ["vector-container"]);

    const selectionColorsSection = getSelectionColorsSection(page);
    const redSelectionColorButton = selectionColorsSection
      .locator("[data-slot='color-picker-trigger']")
      .nth(0);

    const redSelectionColorButtonBox =
      await redSelectionColorButton.boundingBox();
    if (!redSelectionColorButtonBox) {
      throw new Error("Missing selection color button bounds");
    }
    await page.mouse.click(
      redSelectionColorButtonBox.x + 14,
      redSelectionColorButtonBox.y + redSelectionColorButtonBox.height / 2
    );

    const picker = page.locator("[data-slot='color-picker']").last();
    const colorArea = picker.locator("[data-slot='color-picker-selection']");

    await expect(picker).toBeVisible();
    await expect(colorArea).toBeVisible();
    const originalPathStyles = [
      {
        fill: "#f63f3f",
        id: "vector-path-1",
        stroke: "#000000",
      },
      {
        fill: "#ffffff",
        id: "vector-path-2",
        stroke: "#f63f3f",
      },
    ];

    const colorAreaBox = await colorArea.boundingBox();
    expect(colorAreaBox).not.toBeNull();
    if (!colorAreaBox) {
      return;
    }

    const startPoint = {
      x: colorAreaBox.x + colorAreaBox.width * 0.8,
      y: colorAreaBox.y + colorAreaBox.height * 0.25,
    };
    const endPoint = {
      x: colorAreaBox.x + colorAreaBox.width * 0.25,
      y: colorAreaBox.y + colorAreaBox.height * 0.75,
    };

    await page.mouse.move(startPoint.x, startPoint.y);
    await page.mouse.down();
    await page.mouse.move(endPoint.x, endPoint.y, { steps: 8 });
    await page.mouse.up();

    await expect(picker).toBeVisible();
    await expect
      .poll(() => {
        return page.evaluate(() => {
          return Boolean(window.__PUNCHPRESS_EDITOR__?.history.canUndo);
        });
      })
      .toBe(false);
    await expect
      .poll(async () => {
        const state = await getStateSnapshot(page);

        return state.nodes
          .filter((node) => {
            return node.id === "vector-path-1" || node.id === "vector-path-2";
          })
          .map((node) => ({
            fill: node.fill,
            id: node.id,
            stroke: node.stroke,
          }))
          .sort((left, right) => left.id.localeCompare(right.id));
      })
      .toEqual(originalPathStyles);
    await expect
      .poll(async () => {
        const state = await getStateSnapshot(page);
        return state?.selectedNodeId || null;
      })
      .toBe("vector-container");

    await page.mouse.click(10, 10);
    await expect(picker).toBeHidden();
    await expect
      .poll(() => {
        return page.evaluate(() => {
          return Boolean(window.__PUNCHPRESS_EDITOR__?.history.canUndo);
        });
      })
      .toBe(true);
    await expect
      .poll(async () => {
        const state = await getStateSnapshot(page);

        return state.nodes
          .filter((node) => {
            return node.id === "vector-path-1" || node.id === "vector-path-2";
          })
          .map((node) => ({
            fill: node.fill,
            id: node.id,
            stroke: node.stroke,
          }))
          .sort((left, right) => left.id.localeCompare(right.id));
      })
      .not.toEqual(originalPathStyles);

    await page.evaluate(() => {
      window.__PUNCHPRESS_EDITOR__?.history.undo();
    });

    await expect
      .poll(async () => {
        const state = await getStateSnapshot(page);

        return state.nodes
          .filter((node) => {
            return node.id === "vector-path-1" || node.id === "vector-path-2";
          })
          .map((node) => ({
            fill: node.fill,
            id: node.id,
            stroke: node.stroke,
          }))
          .sort((left, right) => left.id.localeCompare(right.id));
      })
      .toEqual(originalPathStyles);
  }
);

test(
  "shows aggregate stroke controls for a selected multi-path vector and applies them to each child path",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorSelectionColorsDocument(page);
    await selectNodes(page, ["vector-container"]);

    const strokeSection = getStrokeSection(page);
    const settings = page.getByRole("dialog", { name: "Stroke" });
    const capTrigger = settings.getByRole("combobox", { name: "Stroke cap" });
    const joinTrigger = settings.getByRole("combobox", { name: "Stroke join" });

    // The child paths' stacks differ in color; unify them first so the vector
    // exposes one shared stroke stack.
    await expect(strokeSection).toHaveCount(0);
    await page.getByRole("button", { name: "Use first" }).click();

    await expect(strokeSection).toBeVisible();
    await openLayerSettings(page, "Stroke");
    await expect(capTrigger).toContainText("Butt");
    await expect(joinTrigger).toContainText("Miter");

    await capTrigger.click();
    await page
      .locator("[data-slot='select-item']")
      .filter({ hasText: "Square" })
      .click();

    await joinTrigger.click();
    await page
      .locator("[data-slot='select-item']")
      .filter({ hasText: "Bevel" })
      .click();

    await expect
      .poll(async () => {
        const state = await getStateSnapshot(page);

        return state.nodes
          .filter((node) => {
            return node.id === "vector-path-1" || node.id === "vector-path-2";
          })
          .map((node) => ({
            id: node.id,
            strokeLineCap: node.strokeLineCap,
            strokeLineJoin: node.strokeLineJoin,
          }))
          .sort((left, right) => left.id.localeCompare(right.id));
      })
      .toEqual([
        {
          id: "vector-path-1",
          strokeLineCap: "square",
          strokeLineJoin: "bevel",
        },
        {
          id: "vector-path-2",
          strokeLineCap: "square",
          strokeLineJoin: "bevel",
        },
      ]);
  }
);

test(
  "applies path stroke cap and join from the properties panel without clearing selection",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorStrokeStyleDocument(page);
    await selectNodes(page, ["vector-node"]);

    const settings = await openLayerSettings(page, "Stroke");
    const capTrigger = settings.getByRole("combobox", { name: "Stroke cap" });
    const joinTrigger = settings.getByRole("combobox", { name: "Stroke join" });
    const getVectorStrokeState = () =>
      page.evaluate(() => {
        const dump = window.__PUNCHPRESS_EDITOR__?.getDebugDump();
        const node = dump?.nodes?.find(
          (candidate) => candidate.id === "vector-node"
        );

        return {
          selectedNodeId: dump?.selection?.primaryId || null,
          selectedNodeIds: dump?.selection?.ids || [],
          strokeLineCap: node?.strokeLineCap || null,
          strokeLineJoin: node?.strokeLineJoin || null,
        };
      });

    await expect(capTrigger).toContainText("Round");
    await expect(joinTrigger).toContainText("Round");

    await capTrigger.click();
    await page
      .locator("[data-slot='select-item']")
      .filter({ hasText: "Square" })
      .click();

    await expect.poll(getVectorStrokeState).toMatchObject({
      selectedNodeId: "vector-node",
      selectedNodeIds: ["vector-node"],
      strokeLineCap: "square",
    });
    await expect(capTrigger).toContainText("Square");

    await joinTrigger.click();
    await page
      .locator("[data-slot='select-item']")
      .filter({ hasText: "Bevel" })
      .click();

    await expect.poll(getVectorStrokeState).toMatchObject({
      selectedNodeId: "vector-node",
      selectedNodeIds: ["vector-node"],
      strokeLineCap: "square",
      strokeLineJoin: "bevel",
    });
    await expect(joinTrigger).toContainText("Bevel");
  }
);

test(
  "keeps the miter scrub fill edge aligned with pointer drag distance",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadVectorStrokeStyleDocument(page);
    await selectNodes(page, ["vector-node"]);
    // The miter limit control only shows for miter joins.
    await page.evaluate(() => {
      window.__PUNCHPRESS_EDITOR__?.appearance.updateLayer(
        { index: 0, list: "strokes" },
        { join: "miter" }
      );
    });

    const settings = await openLayerSettings(page, "Stroke");
    const miterSlider = settings.getByRole("slider", {
      name: "Stroke miter limit",
    });
    const fill = miterSlider.locator("[data-slot='scrub-slider-fill']");

    await expect(miterSlider).toBeVisible();
    await expect(fill).toBeVisible();

    const sliderBox = await miterSlider.boundingBox();
    const edgeBefore = await readFillEdge(fill);

    expect(sliderBox).not.toBeNull();
    expect(edgeBefore).not.toBeNull();

    if (!(sliderBox && edgeBefore !== null)) {
      return;
    }

    const dragDistance = 36;
    const startX = sliderBox.x + sliderBox.width * 0.65;
    const startY = sliderBox.y + sliderBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dragDistance, startY, { steps: 6 });

    const edgeAfter = await readFillEdge(fill);

    await page.mouse.up();

    expect(edgeAfter).not.toBeNull();

    if (edgeAfter === null) {
      return;
    }

    const edgeDelta = edgeAfter - edgeBefore;

    expect(edgeDelta).toBeGreaterThan(dragDistance - 4);
    expect(edgeDelta).toBeLessThan(dragDistance + 4);
  }
);

test(
  "keeps the path corner scrub fill edge aligned with pointer drag distance",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadIrregularVectorCornerDocument(page);
    await selectNodes(page, ["irregular-vector-node"]);

    await page.evaluate(() => {
      window.__PUNCHPRESS_EDITOR__?.document.paths.corners.setRadius(
        12,
        "irregular-vector-node"
      );
    });

    const cornerSlider = page.getByRole("slider", {
      name: "Path corner radius",
    });
    const fill = cornerSlider.locator("[data-slot='scrub-slider-fill']");

    await expect(cornerSlider).toBeVisible();
    await expect(fill).toBeVisible();
    await expect(cornerSlider).toHaveAttribute("aria-valuetext", "12");

    const edgeBefore = await readFillEdge(fill);

    expect(edgeBefore).not.toBeNull();

    if (edgeBefore === null) {
      return;
    }

    const dragDistance = 28;
    const sliderBox = await cornerSlider.boundingBox();

    expect(sliderBox).not.toBeNull();

    if (!sliderBox) {
      return;
    }

    const startX = edgeBefore;
    const startY = sliderBox.y + sliderBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dragDistance, startY, { steps: 6 });

    const edgeAfter = await readFillEdge(fill);

    await page.mouse.up();

    expect(edgeAfter).not.toBeNull();

    if (edgeAfter === null) {
      return;
    }

    const edgeDelta = edgeAfter - edgeBefore;

    expect(edgeDelta).toBeGreaterThan(dragDistance - 4);
    expect(edgeDelta).toBeLessThan(dragDistance + 4);
  }
);

test(
  "shows capped path corner sliders as maxed",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);
    await loadClosedVectorCornerDocument(page);
    await selectNodes(page, ["closed-vector-node"]);

    const cappedValue = await page.evaluate(() => {
      const editor = window.__PUNCHPRESS_EDITOR__;

      if (!editor) {
        return null;
      }

      editor.document.paths.corners.setRadius(999, "closed-vector-node");

      return {
        value:
          editor.document.paths.corners.getSummary("closed-vector-node")
            ?.value ?? 0,
      };
    });

    expect(cappedValue).not.toBeNull();

    if (!cappedValue) {
      return;
    }

    const cornerSlider = page.getByRole("slider", {
      name: "Path corner radius",
    });
    const fill = cornerSlider.locator("[data-slot='scrub-slider-fill']");
    const sliderBox = await cornerSlider.boundingBox();
    const edgeX = await readFillEdge(fill);
    const sliderVisualMax = Number(
      (await cornerSlider.getAttribute("aria-valuemax")) || "0"
    );

    await expect(cornerSlider).toBeVisible();
    await expect(cornerSlider).toHaveAttribute(
      "aria-valuetext",
      MAX_VALUE_TEXT_REGEX
    );
    await expect(cornerSlider).toContainText(MAX_TEXT_PREFIX_REGEX);

    expect(sliderBox).not.toBeNull();
    expect(edgeX).not.toBeNull();
    expect(sliderVisualMax).toBeCloseTo(cappedValue.value, 2);

    if (!(sliderBox && edgeX !== null)) {
      return;
    }

    const sliderMaxX = sliderBox.x + sliderBox.width * 0.96;

    expect(edgeX).toBeGreaterThan(sliderMaxX - 6);
  }
);

test(
  "dragging the path corner slider to the edge uses a stable source shape",
  { tag: ["@appearance", "@selection"] },
  async ({ page }) => {
    await gotoEditor(page);

    const observedValueTexts: Array<string | null> = [];

    for (const steps of [2, 4, 10]) {
      await loadClosedVectorCornerDocument(page);
      await selectNodes(page, ["closed-vector-node"]);

      const expectedMax = await page.evaluate(() => {
        const editor = window.__PUNCHPRESS_EDITOR__;

        if (!editor) {
          return null;
        }

        return Math.round(
          editor.document.paths.corners.getStableMax("closed-vector-node")
        );
      });

      expect(expectedMax).not.toBeNull();

      if (expectedMax === null) {
        return;
      }

      const cornerSlider = page.getByRole("slider", {
        name: "Path corner radius",
      });

      await expect(cornerSlider).toBeVisible();
      await dragSliderToRightEdge(page, cornerSlider, steps);

      const valueText = await cornerSlider.getAttribute("aria-valuetext");

      observedValueTexts.push(valueText);

      await expect(cornerSlider).toHaveAttribute(
        "aria-valuetext",
        `${expectedMax} Max`
      );
    }

    expect(new Set(observedValueTexts).size).toBe(1);
  }
);

// The scrub fill's right edge marks the slider's value.
const readFillEdge = async (fill: Locator) => {
  const box = await fill.boundingBox();

  return box ? box.x + box.width : null;
};
