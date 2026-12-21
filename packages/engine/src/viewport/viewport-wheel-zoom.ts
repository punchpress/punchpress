import { MAX_ZOOM, MIN_ZOOM } from "../constants";
import type { Editor } from "../editor";
import { clamp } from "../math";
import { applyViewport } from "./viewport-move";

const MAX_WHEEL_ZOOM_STEP = 10;
const WHEEL_RATE = Math.log(1.1) / MAX_WHEEL_ZOOM_STEP;

const getViewportClientRect = (editor: Editor): DOMRect | null => {
  const viewer = editor.viewerRef;
  const container = viewer?.getContainer?.();

  if (container?.getBoundingClientRect) {
    return container.getBoundingClientRect();
  }

  return editor.hostRef?.getBoundingClientRect?.() || null;
};

export const zoomAt = (
  editor: Editor,
  clientX: number,
  clientY: number,
  zoom: number
) => {
  const viewer = editor.viewerRef;
  const rect = getViewportClientRect(editor);
  const currentZoom = editor.viewport.zoom;
  if (!viewer || !rect || ![clientX, clientY, zoom].every(Number.isFinite))
    return false;
  const localX = clamp(clientX - rect.left, 0, rect.width);
  const localY = clamp(clientY - rect.top, 0, rect.height);
  const nextZoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
  if (nextZoom === currentZoom) return false;
  const change = 1 / currentZoom - 1 / nextZoom;
  return applyViewport(editor, {
    x: viewer.getScrollLeft() + localX * change,
    y: viewer.getScrollTop() + localY * change,
    zoom: nextZoom,
  });
};

export const zoomViewportFromWheel = (
  editor: Editor,
  {
    clientX,
    clientY,
    deltaY,
  }: { clientX: number; clientY: number; deltaY: number }
) => {
  const delta = clamp(deltaY, -MAX_WHEEL_ZOOM_STEP, MAX_WHEEL_ZOOM_STEP);
  const zoom = clamp(
    editor.viewport.zoom * Math.exp(-delta * WHEEL_RATE),
    MIN_ZOOM,
    MAX_ZOOM
  );
  if (
    !editor.viewerRef ||
    !Number.isFinite(zoom) ||
    zoom === editor.viewport.zoom
  )
    return false;
  const session = editor.viewport.beginContinuousZoom("wheel");
  if (zoomAt(editor, clientX, clientY, zoom)) return true;
  editor.viewport.endContinuousZoom(session);
  return false;
};
