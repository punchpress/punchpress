import { expect, type Page, test } from "@playwright/test";
import {
  createDefaultArtboardNode,
  createDefaultShapeNode,
  createSolidAppearance,
} from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { centerOn, toScreen } from "./helpers/appearance-sweep";
import { gotoEditor, loadDocument, pauseForUi } from "./helpers/editor";
import { changedPixelRatio, type ScreenFrame } from "./helpers/frame-pixels";
import { decodePng } from "./helpers/png";

const print = { height: 5400, width: 4500 };
const at = { rotation: 0, scaleX: 1, scaleY: 1, x: 0, y: 0 };
const zooms = [0.4, 0.16, 0.08, 0.04, 0.02];

const block = (id: string, parentId: string, x: number, y: number) => ({
  ...createDefaultShapeNode("polygon"),
  appearance: createSolidAppearance({ fill: "#0b3d2e" }),
  height: 900,
  id,
  parentId,
  transform: { ...at, x, y },
  width: 1200,
});

const accent = (id: string, x: number, color: string) => ({
  appearance: createSolidAppearance({ fill: color }),
  closed: true,
  fillRule: "nonzero",
  id,
  parentId: "accents",
  segments: [
    [-500, -400],
    [500, -400],
    [0, 400],
  ].map(([px, py]) => ({
    handleIn: { x: 0, y: 0 },
    handleOut: { x: 0, y: 0 },
    point: { x: px, y: py },
    pointType: "corner",
  })),
  transform: { ...at, x, y: 900 },
  type: "path",
  visible: true,
});

const artwork = [
  {
    id: "accents",
    name: "Red accents",
    parentId: "print-0",
    pathComposition: "independent",
    transform: at,
    type: "vector",
    visible: true,
  },
  accent("accent-left", 1100, "#d62718"),
  accent("accent-right", 3400, "#1f6feb"),
  ...Array.from({ length: 12 }, (_, index) => ({
    ...block("bar-" + index, "print-0", 500 + index * 300, 2300),
    width: 100,
  })),
  {
    ...block("shadowed", "print-0", 1300, 3900),
    effects: [
      {
        blur: 0,
        color: "#f28c28",
        enabled: true,
        id: "shadow",
        kind: "drop-shadow",
        opacity: 1,
        x: 260,
        y: 260,
      },
    ],
  },
  block("backdrop", "print-0", 3100, 3900),
  {
    ...block("outlined", "print-0", 2250, 900),
    appearance: {
      fills: [
        {
          enabled: true,
          id: "fade",
          opacity: 1,
          paint: {
            end: { x: 1, y: 0 },
            kind: "linear-gradient",
            start: { x: 0, y: 0 },
            stops: [
              { color: "#7b2cbf", id: "from", offset: 0, opacity: 1 },
              { color: "#7b2cbf", id: "to", offset: 1, opacity: 0.2 },
            ],
          },
        },
      ],
      strokes: [
        {
          align: "outside",
          cap: "butt",
          enabled: true,
          id: "outline",
          join: "miter",
          miterLimit: 4,
          opacity: 1,
          paint: { color: "#111111", kind: "solid" },
          width: 120,
        },
      ],
    },
    height: 500,
    transform: { ...at, rotation: 20, x: 2250, y: 1500 },
    width: 700,
  },
  {
    id: "faded",
    name: "Faded",
    opacity: 0.5,
    parentId: "print-0",
    transform: at,
    type: "group",
    visible: true,
  },
  { ...block("faded-back", "faded", 700, 3100), height: 400, width: 600 },
  {
    ...block("faded-front", "faded", 900, 3200),
    effects: [
      {
        color: "#d62718",
        enabled: true,
        id: "depth",
        kind: "extrude",
        opacity: 1,
        x: 160,
        y: 160,
      },
    ],
    height: 400,
    width: 600,
  },
  {
    ...block("multiplied", "print-0", 3500, 4300),
    appearance: createSolidAppearance({ fill: "#f2c14e" }),
    blendMode: "multiply",
  },
];

const openPrints = async (page: Page, count: number) => {
  const frame = createDefaultArtboardNode();
  const frames = Array.from({ length: count }, (_, index) => ({
    ...frame,
    ...print,
    background: "#ffffff",
    id: "print-" + index,
    transform: { ...at, x: index * 5000, y: 0 },
  }));
  await gotoEditor(page);
  await loadDocument(
    page,
    createPunchFileFromNodes([...frames, ...artwork] as never)
  );
  await page.mouse.move(288, 150);
};

const capture = async (page: Page, zoom: number) => {
  const center = { x: print.width / 2, y: print.height / 2 };
  await centerOn(page, center, zoom);
  await page.mouse.move(288, 150);
  await pauseForUi(page, 300);
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Missing viewport");
  const middle = await toScreen(page, center);
  const width = Math.min(560, print.width * zoom - 8);
  const height = Math.min(400, print.height * zoom - 8);
  const frame: ScreenFrame = {
    image: decodePng(await page.screenshot()),
    viewport,
  };
  return {
    frame,
    region: {
      height,
      width,
      x: middle.x - width / 2,
      y: middle.y - height / 2,
    },
  };
};

for (const deviceScaleFactor of [1, 2]) {
  test.describe(`at ${deviceScaleFactor}x`, () => {
    test.use({ deviceScaleFactor });

    test(
      "a print looks the same alone and among many artboards at every zoom",
      { tag: "@workspace" },
      async ({ page }) => {
        const capturePrints = async (count: number) => {
          await openPrints(page, count);
          const captures = [];
          for (const zoom of zooms) {
            captures.push(await capture(page, zoom));
            const bitmaps = page.locator(
              '[data-canvas-overview-surface="overview"]'
            );
            const thumbnail = print.height * zoom * deviceScaleFactor <= 640;
            await expect(bitmaps).toHaveCount(count > 1 && thumbnail ? 1 : 0);
          }
          return captures;
        };
        const alone = await capturePrints(1);
        const among = await capturePrints(19);

        for (const [index, zoom] of zooms.entries()) {
          const changed = changedPixelRatio(
            alone[index].frame,
            among[index].frame,
            alone[index].region,
            { threshold: 240 }
          );
          expect.soft(changed, `changed pixels at ${zoom}`).toBeLessThan(0.005);
        }
      }
    );
  });
}
