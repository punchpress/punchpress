import type { Editor } from "@punchpress/engine";
import { getCanvasRotateCursor } from "../../canvas-cursor-assets";
import {
  getRotateCursorRotationDegrees,
  type TransformCorner,
} from "../transform-cursor-angle";

export type ResizeHandle = "e" | "n" | "ne" | "nw" | "s" | "se" | "sw" | "w";
export type ResizeEdge = "e" | "n" | "s" | "w";

export interface ScreenPoint {
  x: number;
  y: number;
}

export const getSelectionCanvasPoint = (
  editor: Editor,
  clientX: number,
  clientY: number
): ScreenPoint | null => {
  const host = editor.hostRef;
  const viewer = editor.viewerRef;

  if (!(host && viewer && editor.viewport.zoom > 0)) {
    return null;
  }

  const hostRect = host.getBoundingClientRect();

  return {
    x:
      viewer.getScrollLeft() + (clientX - hostRect.left) / editor.viewport.zoom,
    y: viewer.getScrollTop() + (clientY - hostRect.top) / editor.viewport.zoom,
  };
};

export const getSelectionClientPoint = (event: {
  clientX?: number;
  clientY?: number;
}): ScreenPoint | null => {
  if (typeof event.clientX === "number" && typeof event.clientY === "number") {
    return { x: event.clientX, y: event.clientY };
  }

  return null;
};

export const getRectCenter = (rect: {
  height: number;
  left: number;
  top: number;
  width: number;
}): ScreenPoint => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
});

export const getAngleFromCenter = (center: ScreenPoint, point: ScreenPoint) =>
  (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI;

export const normalizeAngleDelta = (angle: number) => {
  let nextAngle = angle;

  while (nextAngle > 180) {
    nextAngle -= 360;
  }

  while (nextAngle < -180) {
    nextAngle += 360;
  }

  return nextAngle;
};

export const getRotateCursorForCorner = (
  corner: TransformCorner,
  nodeRotationDegrees: number
) =>
  getCanvasRotateCursor(
    getRotateCursorRotationDegrees(corner, nodeRotationDegrees)
  );
