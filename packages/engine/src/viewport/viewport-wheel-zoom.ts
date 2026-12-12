import { MAX_ZOOM, MIN_ZOOM } from "../constants";
import type { Editor } from "../editor";
import { clamp } from "../nodes/primitives/math";
import { applyViewport } from "./viewport-move";

const MAX_WHEEL_ZOOM_STEP = 10;
const WHEEL_ZOOM_DIVISOR = 100;

const getViewportClientRect = (editor: Editor): DOMRect | null => {
  const viewer = editor.viewerRef;
  const container = viewer?.getContainer?.();

  if (container?.getBoundingClientRect) {
    return container.getBoundingClientRect();
  }

  return editor.hostRef?.getBoundingClientRect?.() || null;
};

const getLinearWheelZoomDelta = (deltaY: number) => {
  const sign = Math.sign(deltaY);
  const distance = Math.min(MAX_WHEEL_ZOOM_STEP, Math.abs(deltaY));

  return (-sign * distance) / WHEEL_ZOOM_DIVISOR;
};

const getWheelZoomViewport = ({
  clientX,
  clientY,
  currentZoom,
  deltaY,
  rect,
  scrollLeft,
  scrollTop,
}: {
  clientX: number;
  clientY: number;
  currentZoom: number;
  deltaY: number;
  rect: DOMRect | null;
  scrollLeft: number;
  scrollTop: number;
}) => {
  if (!(rect && currentZoom > 0)) {
    return null;
  }

  const width = Math.max(rect.width, 1);
  const height = Math.max(rect.height, 1);
  const localX = clamp(clientX - rect.left, 0, width);
  const localY = clamp(clientY - rect.top, 0, height);
  const zoomDelta = getLinearWheelZoomDelta(deltaY);
  const nextZoom = clamp(
    currentZoom + zoomDelta * currentZoom,
    MIN_ZOOM,
    MAX_ZOOM
  );

  if (nextZoom === currentZoom) {
    return null;
  }

  const anchorX = scrollLeft + localX / currentZoom;
  const anchorY = scrollTop + localY / currentZoom;

  return {
    x: anchorX - localX / nextZoom,
    y: anchorY - localY / nextZoom,
    zoom: nextZoom,
  };
};

export const zoomViewportFromWheel = (
  editor: Editor,
  {
    clientX,
    clientY,
    deltaY,
  }: { clientX: number; clientY: number; deltaY: number }
) => {
  const viewer = editor.viewerRef;
  if (!viewer) {
    return false;
  }

  const nextViewport = getWheelZoomViewport({
    clientX,
    clientY,
    currentZoom: editor.zoom,
    deltaY,
    rect: getViewportClientRect(editor),
    scrollLeft: viewer.getScrollLeft(),
    scrollTop: viewer.getScrollTop(),
  });

  if (!nextViewport) {
    return false;
  }

  // Reuse begins before the camera moves, so the first scaled frame reuses.
  editor.beginContinuousZoom("wheel");

  return applyViewport(editor, nextViewport);
};
