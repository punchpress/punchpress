import {
  CursorMove02Icon,
  CursorPointer01Icon,
  HandGrabIcon,
} from "@hugeicons-pro/core-duotone-rounded";
import {
  Add01Icon,
  ArrowDiagonalIcon,
  ArrowMoveLeftDownIcon,
  Cursor01Icon as Cursor01SolidIcon,
  Cursor02Icon as Cursor02SolidIcon,
  PenTool03Icon,
  PenToolAddIcon,
  PenToolMinusIcon,
  ScrollHorizontalIcon,
} from "@hugeicons-pro/core-solid-rounded";
import type { IconSvgElement } from "@hugeicons/react";

export type CursorIconStyle =
  | "duotone"
  | "move"
  | "solid"
  | "solid-halo"
  | "solid-outline-blur"
  | "solid-outline-filter";

export type CursorColorValue = string | (() => string);

export interface CursorHotspot {
  scale?: number;
  x: number;
  y: number;
}

export interface MoveDecorationConfig {
  outlineColor: CursorColorValue;
  outlineWidth: number;
  strokeColor: CursorColorValue;
  strokeWidth: number;
}

export interface CursorConfig {
  fallback: string;
  fillColor: CursorColorValue;
  hotspot: CursorHotspot;
  icon: IconSvgElement;
  iconStyle: CursorIconStyle;
  moveDecoration?: MoveDecorationConfig;
  outlineAlphaBoost: number;
  outlineColor: CursorColorValue;
  outlineScale: number;
  outlineWidth: number;
  rotateDegrees: number;
  scale: number;
  scaleOrigin: "center" | "top-left";
  size: number;
  strokeColor: CursorColorValue;
}

export const CURSOR_GLOBALS = {
  activeScale: 0.66,
  hotspotMultiplier: 1.2,
  sizeMultiplier: 1.25,
};

const scaleCursorSize = (size: number) => {
  return Math.round(size * CURSOR_GLOBALS.sizeMultiplier);
};

const DEFAULT_CURSOR_SIZE = scaleCursorSize(17);
const ADD_CURSOR_SIZE = scaleCursorSize(24);
const BASE_CURSOR_SIZE = scaleCursorSize(19);
const MOVE_CURSOR_SIZE = scaleCursorSize(25);
const HAND_CURSOR_SIZE = scaleCursorSize(25);
const ROTATE_CURSOR_SIZE = scaleCursorSize(23);
const SCALE_CURSOR_SIZE = scaleCursorSize(26);
const SCROLL_HORIZONTAL_CURSOR_SIZE = scaleCursorSize(24);

const defineCursorConfig = (
  overrides: Partial<CursorConfig> &
    Pick<CursorConfig, "fallback" | "hotspot" | "icon" | "iconStyle" | "size">
): CursorConfig => ({
  fillColor: "#111111",
  outlineAlphaBoost: 3.4,
  outlineColor: "#ffffff",
  outlineScale: 0.72,
  outlineWidth: 0,
  rotateDegrees: 0,
  scale: 1,
  scaleOrigin: "center",
  strokeColor: "#ffffff",
  ...overrides,
});

export const CURSOR_CONFIGS = {
  add: defineCursorConfig({
    fallback: "crosshair",
    hotspot: { x: 15, y: 15 },
    icon: Add01Icon,
    iconStyle: "solid-outline-blur",
    scale: 0.9,
    size: ADD_CURSOR_SIZE,
  }),
  default: defineCursorConfig({
    fallback: "default",
    hotspot: { x: 3, y: 2 },
    icon: Cursor01SolidIcon,
    iconStyle: "solid-outline-blur",
    outlineScale: 0.8,
    size: DEFAULT_CURSOR_SIZE,
  }),
  grab: defineCursorConfig({
    fallback: "grab",
    fillColor: "#ffffff",
    hotspot: { scale: 1, x: 11, y: 5 },
    icon: HandGrabIcon,
    iconStyle: "duotone",
    outlineAlphaBoost: 1,
    outlineScale: 1,
    size: HAND_CURSOR_SIZE,
    strokeColor: "#111111",
  }),
  grabbing: defineCursorConfig({
    fallback: "grabbing",
    fillColor: "#ffffff",
    hotspot: {
      scale: CURSOR_GLOBALS.activeScale,
      x: 11,
      y: 5,
    },
    icon: HandGrabIcon,
    iconStyle: "duotone",
    outlineAlphaBoost: 1,
    outlineScale: 1,
    scale: CURSOR_GLOBALS.activeScale,
    size: HAND_CURSOR_SIZE,
    strokeColor: "#111111",
  }),
  move: defineCursorConfig({
    fallback: "move",
    hotspot: { x: 3, y: 2 },
    icon: CursorMove02Icon,
    iconStyle: "move",
    moveDecoration: {
      outlineColor: "#ffffff",
      outlineWidth: 2.6,
      strokeColor: "#111111",
      strokeWidth: 1.5,
    },
    outlineAlphaBoost: 1,
    outlineScale: 1,
    scale: BASE_CURSOR_SIZE / MOVE_CURSOR_SIZE,
    scaleOrigin: "top-left",
    size: MOVE_CURSOR_SIZE,
  }),
  node: defineCursorConfig({
    fallback: "default",
    hotspot: { x: 3, y: 2 },
    icon: Cursor02SolidIcon,
    iconStyle: "solid-outline-blur",
    outlineScale: 0.8,
    size: DEFAULT_CURSOR_SIZE,
  }),
  penTool: defineCursorConfig({
    fallback: "crosshair",
    hotspot: { x: 6, y: 20 },
    icon: PenTool03Icon,
    iconStyle: "solid-outline-blur",
    size: BASE_CURSOR_SIZE,
  }),
  penToolAdd: defineCursorConfig({
    fallback: "crosshair",
    hotspot: { x: 6, y: 21 },
    icon: PenToolAddIcon,
    iconStyle: "solid-outline-blur",
    size: BASE_CURSOR_SIZE,
  }),
  penToolMinus: defineCursorConfig({
    fallback: "crosshair",
    hotspot: { x: 6, y: 21 },
    icon: PenToolMinusIcon,
    iconStyle: "solid-outline-blur",
    size: BASE_CURSOR_SIZE,
  }),
  pointer: defineCursorConfig({
    fallback: "pointer",
    hotspot: { x: 6, y: 3 },
    icon: CursorPointer01Icon,
    iconStyle: "duotone",
    outlineAlphaBoost: 1,
    outlineScale: 1,
    size: BASE_CURSOR_SIZE,
  }),
  rotate: defineCursorConfig({
    fallback: "crosshair",
    hotspot: { scale: 0.7, x: 12, y: 12 },
    icon: ArrowMoveLeftDownIcon,
    iconStyle: "solid-outline-blur",
    outlineAlphaBoost: 3.6,
    outlineScale: 0.55,
    scale: 0.8,
    size: ROTATE_CURSOR_SIZE,
  }),
  scale: defineCursorConfig({
    fallback: "nwse-resize",
    hotspot: { x: 13, y: 13 },
    icon: ArrowDiagonalIcon,
    iconStyle: "solid-outline-blur",
    outlineAlphaBoost: 3.6,
    outlineScale: 0.6,
    scale: 0.75,
    size: SCALE_CURSOR_SIZE,
  }),
  scrollHorizontal: defineCursorConfig({
    fallback: "ew-resize",
    hotspot: { scale: 0.84, x: 12, y: 12 },
    icon: ScrollHorizontalIcon,
    iconStyle: "solid-outline-filter",
    outlineAlphaBoost: 1,
    outlineScale: 0.6,
    scale: 0.84,
    size: SCROLL_HORIZONTAL_CURSOR_SIZE,
  }),
} satisfies Record<string, CursorConfig>;
