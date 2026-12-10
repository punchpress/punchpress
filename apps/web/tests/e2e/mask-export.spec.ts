import { expect, test } from "@playwright/test";
import { createDefaultShapeNode } from "@punchpress/engine";
import { createPunchFileFromNodes } from "@punchpress/punch-schema";
import { gotoEditor, loadDocument } from "./helpers/editor";
import { decodePng, encodePngDataUrl } from "./helpers/png";

const GREEN = [0, 255, 0, 255];
const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];
const KAPPA = 0.5523;

const fill = (size: number, color: readonly number[]) =>
  encodePngDataUrl(size, size, () => color);

const at = (x: number, y: number) => ({
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  x,
  y,
});

const image = (id: string, x: number, y: number, src: string, extra = {}) => ({
  height: 40,
  id,
  name: id,
  opacity: 1,
  parentId: "board",
  src,
  transform: at(x, y),
  type: "image",
  visible: true,
  width: 40,
  ...extra,
});

const maskSettings = {
  density: 1,
  enabled: true,
  feather: 0,
  linked: true,
  placement: null,
};

// Hide All, then a painted 20 × 20 reveal in the middle of a 40 × 40 image.
const revealSquare = (feather: number) => ({
  ...maskSettings,
  assetId: null,
  bounds: { height: 20, width: 20, x: 10, y: 10 },
  feather,
  outside: 0,
  src: fill(20, [0, 0, 0, 255]),
});

const circleContour = (cx: number, cy: number, r: number) => {
  const k = r * KAPPA;
  const point = (x: number, y: number, hx: number, hy: number) => ({
    handleIn: { x: -hx, y: -hy },
    handleOut: { x: hx, y: hy },
    point: { x, y },
    pointType: "smooth",
  });

  return {
    closed: true,
    segments: [
      point(cx + r, cy, 0, k),
      point(cx, cy + r, -k, 0),
      point(cx - r, cy, 0, -k),
      point(cx, cy - r, k, 0),
    ],
  };
};

const nodes = [
  {
    background: null,
    height: 100,
    id: "board",
    locked: false,
    name: "Board",
    opacity: 1,
    parentId: "root",
    transform: at(0, 0),
    type: "artboard",
    visible: true,
    width: 340,
  },
  image("reveal", 10, 10, fill(40, GREEN), { mask: revealSquare(0) }),
  image("feathered", 60, 10, fill(40, GREEN), { mask: revealSquare(8) }),
  // Opaque blue on the left half, 50% blue on the right half.
  image(
    "base",
    110,
    10,
    encodePngDataUrl(40, 40, (x) => [0, 0, 255, x < 20 ? 255 : 128])
  ),
  {
    ...image(
      "texture",
      100,
      0,
      encodePngDataUrl(60, 60, () => RED)
    ),
    clipped: true,
    height: 60,
    width: 60,
  },
  image("circle", 160, 10, fill(40, GREEN), {
    vectorMask: {
      ...maskSettings,
      contours: [circleContour(20, 20, 15)],
      fillRule: "nonzero",
      invert: false,
    },
  }),
  // A base with a hard blue shadow offset by (10, 10).
  {
    ...createDefaultShapeNode("polygon"),
    effects: [
      {
        blur: 0,
        color: "#0000ff",
        enabled: true,
        id: "shadow",
        kind: "drop-shadow",
        opacity: 1,
        x: 10,
        y: 10,
      },
    ],
    height: 40,
    id: "shadowed",
    parentId: "board",
    transform: at(230, 30),
    width: 40,
  },
  {
    ...image(
      "over-shadow",
      200,
      0,
      encodePngDataUrl(70, 70, () => RED)
    ),
    clipped: true,
    height: 70,
    width: 70,
  },
  {
    id: "masked-group",
    mask: {
      ...revealSquare(0),
      bounds: { height: 20, width: 20, x: 290, y: 20 },
    },
    name: "Group",
    opacity: 1,
    parentId: "board",
    transform: at(0, 0),
    type: "group",
    visible: true,
  },
  { ...image("grouped", 280, 10, fill(40, GREEN)), parentId: "masked-group" },
  // Unlinked: the mask stays at document (30..50, 70..90) while the image
  // is turned a quarter.
  image("unlinked", 10, 60, fill(40, GREEN), {
    mask: {
      ...revealSquare(0),
      bounds: { height: 20, width: 20, x: 0, y: 0 },
      linked: false,
      placement: [1, 0, 0, 1, 30, 70],
    },
    transform: { ...at(10, 60), rotation: 90 },
  }),
  // Reveal All with a painted hidden square, at half density.
  image("half-hidden", 60, 60, fill(40, GREEN), {
    mask: {
      ...revealSquare(0),
      density: 0.5,
      outside: 255,
      src: fill(20, [0, 0, 0, 0]),
    },
  }),
  image("inverted-circle", 110, 60, fill(40, GREEN), {
    vectorMask: {
      ...maskSettings,
      contours: [circleContour(20, 20, 15)],
      fillRule: "nonzero",
      invert: true,
    },
  }),
];

const exportPng = async (page) => {
  await page.evaluate(() => {
    const record = { bytes: [] as number[] };
    window.__SAVE_PICKER__ = record;
    window.showSaveFilePicker = () =>
      Promise.resolve({
        createWritable: async () => ({
          close: () => Promise.resolve(),
          write: async (blob: Blob) => {
            record.bytes = [...new Uint8Array(await blob.arrayBuffer())];
          },
        }),
        name: "Masks.png",
      });
  });
  await page.keyboard.press("ControlOrMeta+e");
  await expect
    .poll(() => page.evaluate(() => window.__SAVE_PICKER__.bytes.length))
    .toBeGreaterThan(0);

  const bytes = await page.evaluate(() => window.__SAVE_PICKER__.bytes);
  const png = decodePng(Buffer.from(bytes));

  return (x: number, y: number) => {
    const offset = (y * png.width + x) * 4;
    return [...png.data.subarray(offset, offset + 4)];
  };
};

test("PNG export shows layer masks, vector masks, and clipping", async ({
  page,
}) => {
  await gotoEditor(page);
  await loadDocument(page, createPunchFileFromNodes(nodes as never));
  await page.evaluate(() => window.__PUNCHPRESS_EDITOR__?.setSelectedNodes([]));

  const pixel = await exportPng(page);

  // Hide All with a painted square: the image shows only inside it.
  expect(pixel(30, 30)).toEqual(GREEN);
  expect(pixel(14, 14)[3]).toBe(0);

  // Feather 8 (σ 4) softens the square's edge to about half.
  expect(pixel(70, 30)[3]).toBeGreaterThan(90);
  expect(pixel(70, 30)[3]).toBeLessThan(170);
  expect(pixel(80, 30)[3]).toBeGreaterThanOrEqual(240);
  expect(pixel(62, 12)[3]).toBeLessThanOrEqual(3);

  // The clipped texture takes the base's alpha exactly (source-atop).
  expect(pixel(120, 30)).toEqual(RED);
  const edge = pixel(140, 30);
  expect(Math.abs(edge[3] - 128)).toBeLessThanOrEqual(2);
  expect(edge[0]).toBeGreaterThanOrEqual(253);
  expect(edge[2]).toBeLessThanOrEqual(2);
  expect(pixel(104, 4)[3]).toBe(0);

  // A circle vector mask.
  expect(pixel(180, 30)).toEqual(GREEN);
  expect(pixel(163, 13)[3]).toBe(0);

  // The base's shadow paints under the clip group but does not clip.
  expect(pixel(215, 15)).toEqual(RED);
  expect(pixel(255, 55)).toEqual(BLUE);
  expect(pixel(205, 5)[3]).toBe(0);

  // A group mask in the group's parent space.
  expect(pixel(300, 30)).toEqual(GREEN);
  expect(pixel(285, 15)[3]).toBe(0);

  // An unlinked mask keeps its document placement.
  expect(pixel(40, 80)).toEqual(GREEN);
  expect(pixel(20, 80)[3]).toBe(0);

  // Reveal All keeps the outside; density 0.5 half-hides the painted square.
  expect(pixel(62, 62)).toEqual(GREEN);
  expect(Math.abs(pixel(80, 80)[3] - 128)).toBeLessThanOrEqual(2);

  // An inverted vector mask hides the circle and keeps the rest.
  expect(pixel(130, 80)[3]).toBe(0);
  expect(pixel(112, 62)).toEqual(GREEN);
});
