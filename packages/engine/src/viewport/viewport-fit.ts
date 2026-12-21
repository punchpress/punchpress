import { MAX_ZOOM, MIN_ZOOM } from "../constants";
import type { Editor } from "../editor";
import { clamp } from "../math";
import type { BoundsEdges, Point, Size } from "../nodes";

export interface FocusViewportOptions {
  maxZoom?: number;
  padding?: number;
  paddingX?: number;
  paddingY?: number;
}

export const getDocumentViewport = (editor: Editor, fitArea?: Point & Size) => {
  const host = editor.hostRef;
  if (!host) {
    return null;
  }
  const visibleIds = editor.nodes
    .getEffectiveSelectionIds(editor.nodes.getChildIds())
    .filter((id) => editor.nodes.isEffectivelyVisible(id));
  const bounds = editor.selection.getBounds(visibleIds);
  if (!bounds) {
    return null;
  }

  const area = fitArea ?? editor.getViewportFitArea?.() ?? getHostArea(host);
  return getFittedViewport(bounds, area);
};

export const getHostArea = (host: HTMLElement) => {
  const { width, height } = host.getBoundingClientRect();
  return { width, height, x: 0, y: 0 };
};

export const getFittedViewport = (
  bounds: BoundsEdges,
  area: Point & Size,
  options: FocusViewportOptions = {}
) => {
  const width = Math.max(area.width, 1);
  const height = Math.max(area.height, 1);
  const padding = Math.min(options.padding ?? 24, width / 4, height / 4);
  const maxZoom = options.maxZoom ?? 1;
  const contentWidth = Math.max(bounds.maxX - bounds.minX, 1);
  const contentHeight = Math.max(bounds.maxY - bounds.minY, 1);
  const zoom = clamp(
    Math.min(
      options.paddingX === undefined
        ? (width - 2 * padding) / contentWidth
        : width / (contentWidth + 2 * options.paddingX),
      options.paddingY === undefined
        ? (height - 2 * padding) / contentHeight
        : height / (contentHeight + 2 * options.paddingY),
      maxZoom
    ),
    MIN_ZOOM,
    MAX_ZOOM
  );
  return {
    x: bounds.minX + contentWidth / 2 - (area.x + width / 2) / zoom,
    y: bounds.minY + contentHeight / 2 - (area.y + height / 2) / zoom,
    zoom,
  };
};
