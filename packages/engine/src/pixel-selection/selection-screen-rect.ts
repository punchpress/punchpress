import type { Editor } from "../editor";
import type { RasterPoint } from "../raster/contracts";
import { getViewportWorldBounds } from "../viewport/viewport-queries";
import { planeToWorldPoint } from "./plane";

export type ScreenRect = {
  height: number;
  width: number;
  x: number;
  y: number;
};

/**
 * The visible selection's bounding box in canvas-host px, for chrome that
 * floats beside it (the contextual task bar). Null without a selection or
 * a mounted viewport.
 */
export const getSelectionScreenRect = (editor: Editor): ScreenRect | null => {
  const plane = editor.pixelSelection.getPlane();
  const mask = editor.pixelSelection.getMask();
  const viewport = getViewportWorldBounds(editor);

  if (!(plane && mask && viewport)) {
    return null;
  }

  const { rect } = mask;
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x, y: rect.y + rect.height },
    { x: rect.x + rect.width, y: rect.y + rect.height },
  ]
    .map((point) => planeToWorldPoint(editor, plane, point))
    .filter((point): point is RasterPoint => Boolean(point))
    .map((point) => ({
      x: (point.x - viewport.minX) * editor.zoom,
      y: (point.y - viewport.minY) * editor.zoom,
    }));

  if (corners.length === 0) {
    return null;
  }

  const minX = Math.min(...corners.map((point) => point.x));
  const minY = Math.min(...corners.map((point) => point.y));

  return {
    height: Math.max(...corners.map((point) => point.y)) - minY,
    width: Math.max(...corners.map((point) => point.x)) - minX,
    x: minX,
    y: minY,
  };
};
