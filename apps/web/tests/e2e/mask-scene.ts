import { createDefaultShapeNode } from "@punchpress/engine";
import { encodePngDataUrl } from "./helpers/png";

// A 340 × 100 artboard ("board", transparent) holding one case per mask
// feature: painted and feathered layer masks, clipping at partial base
// alpha, vector masks, a shadowed clip base, a group mask, an unlinked mask,
// density, and an inverted vector mask.

export const GREEN = [0, 255, 0, 255];
export const RED = [255, 0, 0, 255];
export const BLUE = [0, 0, 255, 255];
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

export const MASK_SCENE_NODES = [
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
