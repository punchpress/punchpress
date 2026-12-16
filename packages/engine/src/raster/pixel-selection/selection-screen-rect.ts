import type { Editor } from "../../editor";
import { getViewportWorldBounds } from "../../viewport";
import type { RasterPoint } from "../contracts";
import { planeToWorldPoint } from "./plane";

export type ScreenRect = {
  planeTop: number;
  planeBottom: number;
  height: number;
  width: number;
  x: number;
  y: number;
};

export const getSelectionScreenRect = (editor: Editor): ScreenRect | null => {
  const plane = editor.pixelSelection.getPlane();
  const mask = editor.pixelSelection.getMask();
  const viewport = getViewportWorldBounds(editor);

  if (!(plane && mask && viewport)) {
    return null;
  }

  const { rect } = mask;
  const corners = (
    editor.pixelSelection.edit.session?.quad?.points ?? [
      { x: rect.x, y: rect.y },
      { x: rect.x + rect.width, y: rect.y },
      { x: rect.x, y: rect.y + rect.height },
      { x: rect.x + rect.width, y: rect.y + rect.height },
    ]
  )
    .map((point) => planeToWorldPoint(editor, plane, point))
    .filter((point): point is RasterPoint => Boolean(point))
    .map((point) => ({
      x: (point.x - viewport.minX) * editor.viewport.zoom,
      y: (point.y - viewport.minY) * editor.viewport.zoom,
    }));

  if (corners.length === 0) {
    return null;
  }

  const minX = Math.min(...corners.map((point) => point.x));
  const minY = Math.min(...corners.map((point) => point.y));

  const edges = [0, plane.width].flatMap((x) =>
    [0, plane.height].map(
      (y) =>
        ((planeToWorldPoint(editor, plane, { x, y })?.y ?? 0) - viewport.minY) *
        editor.viewport.zoom
    )
  );
  return {
    planeTop: Math.min(...edges) - (plane.kind === "frame" ? 28 : 0),
    planeBottom: Math.max(...edges),
    height: Math.max(...corners.map((point) => point.y)) - minY,
    width: Math.max(...corners.map((point) => point.x)) - minX,
    x: minX,
    y: minY,
  };
};
