import type { Editor } from "@punchpress/engine";
import { clamp } from "@/lib/math";
import type {
  TextPathBounds,
  TextPathMatrix,
  TextPathPoint,
} from "./path-geometry";

export const BEND_HANDLE_ICON_SIZE = 40;
export const BEND_HANDLE_SCREEN_GAP = 10;
export const ARCH_HANDLE_SCREEN_GAP = 62;
export const POSITION_HANDLE_ICON_SIZE = 40;
export const POSITION_HANDLE_SCREEN_GAP = 10;
export const WAVE_HANDLE_SCREEN_GAP = 65;
export const WAVE_HANDLE_PAIR_GAP = 8;

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

export const getBoundsCenter = (
  bounds: TextPathBounds | null | undefined
): TextPathPoint | null => {
  if (!bounds) {
    return null;
  }

  return {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  };
};

export const getTextPathCanvasPoint = (
  editor: Editor,
  clientX: number,
  clientY: number
): TextPathPoint => {
  const viewer = editor.viewerRef;
  const host = editor.hostRef;

  if (!(viewer && host)) {
    return { x: 0, y: 0 };
  }

  const rect = host.getBoundingClientRect();

  return {
    x: viewer.getScrollLeft() + (clientX - rect.left) / editor.viewport.zoom,
    y: viewer.getScrollTop() + (clientY - rect.top) / editor.viewport.zoom,
  };
};

const getProjectedVector = (
  matrix: TextPathMatrix | null | undefined,
  vector: TextPathPoint | null | undefined
): TextPathPoint | null => {
  if (!(matrix && vector)) {
    return null;
  }

  return {
    x: matrix.a * vector.x + matrix.c * vector.y,
    y: matrix.b * vector.x + matrix.d * vector.y,
  };
};

export const getProjectedVectorAngleDeg = (
  matrix: TextPathMatrix | null | undefined,
  vector: TextPathPoint
): number => {
  const projectedVector = getProjectedVector(matrix, vector);

  if (!projectedVector) {
    return 0;
  }

  return (Math.atan2(projectedVector.y, projectedVector.x) * 180) / Math.PI;
};

export const getProjectedUnitVector = (
  matrix: TextPathMatrix | null | undefined,
  vector: TextPathPoint
): TextPathPoint | null => {
  const projectedVector = getProjectedVector(matrix, vector);

  if (!projectedVector) {
    return null;
  }

  const length = Math.hypot(projectedVector.x, projectedVector.y);

  if (length <= 0.001) {
    return null;
  }

  return {
    x: projectedVector.x / length,
    y: projectedVector.y / length,
  };
};

const getLowZoomScale = (zoom: number, minScale: number) => {
  if (!Number.isFinite(zoom)) {
    return 1;
  }

  return clamp((zoom - 0.12) / (0.55 - 0.12), 0, 1) * (1 - minScale) + minScale;
};

export const getTextPathHandleVisualScale = (zoom: number) =>
  getLowZoomScale(zoom, 0.72);

export const getTextPathHandleOffsetScale = (zoom: number) => {
  if (!Number.isFinite(zoom)) {
    return 1;
  }

  const t = clamp((zoom - 0.1) / (1 - 0.1), 0, 1);

  return 0.28 + easeOutCubic(t) * 0.72;
};

export const getScaledIconSize = (iconSize: number, scale: number) =>
  Math.round(iconSize * scale * 10) / 10;

export const getScreenOffsetFromGap = (
  iconSize: number,
  scale: number,
  gap: number,
  offsetScale = 1
) => getScaledIconSize(iconSize, scale) / 2 + gap * offsetScale;

export const getWavePairOffset = (scale: number, offsetScale = 1) =>
  getScaledIconSize(BEND_HANDLE_ICON_SIZE, scale) / 2 +
  (WAVE_HANDLE_PAIR_GAP * offsetScale) / 2;
