import type { CSSProperties } from "react";
import {
  CURSOR_CONFIGS,
  CURSOR_GLOBALS,
  type CursorColorValue,
  type CursorConfig,
  type CursorHotspot,
  type MoveDecorationConfig,
} from "./canvas-cursor-configs";
import { createCanvasCursor } from "./canvas-cursor-svg";

const resolveHotspot = ({ scale = 1, x, y }: CursorHotspot) => {
  return {
    x: Math.round(x * CURSOR_GLOBALS.hotspotMultiplier * scale),
    y: Math.round(y * CURSOR_GLOBALS.hotspotMultiplier * scale),
  };
};

const resolveCursorColor = (color: CursorColorValue) => {
  return typeof color === "function" ? color() : color;
};

const resolveMoveDecoration = (moveDecoration?: MoveDecorationConfig) => {
  if (!moveDecoration) {
    return undefined;
  }

  return {
    outlineColor: resolveCursorColor(moveDecoration.outlineColor),
    outlineWidth: moveDecoration.outlineWidth,
    strokeColor: resolveCursorColor(moveDecoration.strokeColor),
    strokeWidth: moveDecoration.strokeWidth,
  };
};

const normalizeRotationDegrees = (rotationDegrees: number) => {
  const normalizedRotation = rotationDegrees % 360;

  return normalizedRotation < 0 ? normalizedRotation + 360 : normalizedRotation;
};

const createCanvasCursorFromConfig = (
  config: CursorConfig,
  {
    hotspot = resolveHotspot(config.hotspot),
    rotateDegrees = config.rotateDegrees,
  }: {
    hotspot?: { x: number; y: number };
    rotateDegrees?: number;
  } = {}
) => {
  return createCanvasCursor(config.icon, {
    fallback: config.fallback,
    fillColor: resolveCursorColor(config.fillColor),
    hotspot,
    iconStyle: config.iconStyle,
    moveDecoration: resolveMoveDecoration(config.moveDecoration),
    outlineAlphaBoost: config.outlineAlphaBoost,
    outlineColor: resolveCursorColor(config.outlineColor),
    outlineScale: config.outlineScale,
    outlineWidth: config.outlineWidth,
    rotateDegrees,
    scale: config.scale,
    scaleOrigin: config.scaleOrigin,
    size: config.size,
    strokeColor: resolveCursorColor(config.strokeColor),
  });
};

const createCanvasCursorFactory = (config: CursorConfig) => {
  const cache = new Map<string, string>();

  return ({ rotateDegrees = config.rotateDegrees } = {}) => {
    const hotspot = resolveHotspot(config.hotspot);
    const normalizedRotation = normalizeRotationDegrees(rotateDegrees);
    const cacheKey = `${hotspot.x}:${hotspot.y}:${normalizedRotation}`;
    const cachedCursor = cache.get(cacheKey);

    if (cachedCursor) {
      return cachedCursor;
    }

    const cursor = createCanvasCursorFromConfig(config, {
      hotspot,
      rotateDegrees: normalizedRotation,
    });

    cache.set(cacheKey, cursor);

    return cursor;
  };
};

const createScaleCursor = createCanvasCursorFactory(CURSOR_CONFIGS.scale);
const createRotateCursor = createCanvasCursorFactory(CURSOR_CONFIGS.rotate);

export const getCanvasScaleCursor = (rotationDegrees = 0) => {
  return createScaleCursor({ rotateDegrees: rotationDegrees });
};

export const getCanvasRotateCursor = (rotationDegrees = 0) => {
  return createRotateCursor({ rotateDegrees: rotationDegrees });
};

const createCanvasCursorStyle = () =>
  ({
    "--canvas-cursor-add": createCanvasCursorFromConfig(CURSOR_CONFIGS.add),
    "--canvas-cursor-default": createCanvasCursorFromConfig(
      CURSOR_CONFIGS.default
    ),
    "--canvas-cursor-grab": createCanvasCursorFromConfig(CURSOR_CONFIGS.grab),
    "--canvas-cursor-grabbing": createCanvasCursorFromConfig(
      CURSOR_CONFIGS.grabbing
    ),
    "--canvas-cursor-move": createCanvasCursorFromConfig(CURSOR_CONFIGS.move),
    "--canvas-cursor-node": createCanvasCursorFromConfig(CURSOR_CONFIGS.node),
    "--canvas-cursor-pen-tool": createCanvasCursorFromConfig(
      CURSOR_CONFIGS.penTool
    ),
    "--canvas-cursor-pen-tool-add": createCanvasCursorFromConfig(
      CURSOR_CONFIGS.penToolAdd
    ),
    "--canvas-cursor-pen-tool-minus": createCanvasCursorFromConfig(
      CURSOR_CONFIGS.penToolMinus
    ),
    "--canvas-cursor-pointer": createCanvasCursorFromConfig(
      CURSOR_CONFIGS.pointer
    ),
    "--canvas-cursor-rotate": getCanvasRotateCursor(),
    "--canvas-cursor-scale": getCanvasScaleCursor(),
    "--canvas-cursor-scroll-horizontal": createCanvasCursorFromConfig(
      CURSOR_CONFIGS.scrollHorizontal
    ),
  }) as CSSProperties;

let canvasCursorStyle: CSSProperties | null = null;

export const getCanvasCursorStyle = () => {
  canvasCursorStyle ??= createCanvasCursorStyle();

  return canvasCursorStyle;
};
