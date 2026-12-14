import type { EditorViewport } from "../document";
import type { Editor } from "../editor";

const getViewportBounds = (editor: Editor) => {
  const host = editor.hostRef;
  const viewer = editor.viewerRef;

  if (!(host && viewer && editor.viewport.zoom > 0)) {
    return null;
  }

  const rect = host.getBoundingClientRect();
  const scrollLeft = viewer.getScrollLeft();
  const scrollTop = viewer.getScrollTop();
  const zoom = editor.viewport.zoom;

  return {
    minX: scrollLeft,
    minY: scrollTop,
    maxX: scrollLeft + rect.width / zoom,
    maxY: scrollTop + rect.height / zoom,
    width: rect.width / zoom,
    height: rect.height / zoom,
  };
};

export const getViewportCenter = (editor: Editor) => {
  const bounds = getViewportBounds(editor);

  if (!bounds) {
    return null;
  }

  return {
    x: bounds.minX + bounds.width / 2,
    y: bounds.minY + bounds.height / 2,
  };
};

export const getViewportWorldBounds = getViewportBounds;

export const setViewport = (
  editor: Editor,
  viewport: Partial<EditorViewport>
) => {
  const previousViewport = editor.viewportState;
  const nextViewport = {
    x: viewport.x ?? previousViewport.x,
    y: viewport.y ?? previousViewport.y,
    zoom: viewport.zoom ?? previousViewport.zoom,
  };
  const didChange =
    nextViewport.x !== previousViewport.x ||
    nextViewport.y !== previousViewport.y ||
    nextViewport.zoom !== previousViewport.zoom;

  editor.viewportState = nextViewport;

  if (didChange) {
    editor.viewport.notifyPresentationChanged();
  }

  const storeViewport = editor.getState().viewport;

  if (
    !editor.viewport.isInteracting &&
    (nextViewport.x !== storeViewport.x ||
      nextViewport.y !== storeViewport.y ||
      nextViewport.zoom !== storeViewport.zoom)
  ) {
    editor.getState().setViewport(nextViewport);
  }

  return didChange;
};

export const syncViewportInteraction = (
  editor: Editor,
  wasInteracting: boolean
) => {
  const isInteracting = editor.viewportHeld || editor.viewportGestureActive;

  if (wasInteracting === isInteracting) {
    return;
  }

  const storeViewport = editor.getState().viewport;
  const viewport = editor.viewportState;

  if (
    !isInteracting &&
    (storeViewport.x !== viewport.x ||
      storeViewport.y !== viewport.y ||
      storeViewport.zoom !== viewport.zoom)
  ) {
    editor.getState().setViewport(viewport);
  }

  editor.selection.preview.notifyInteractionChanged();
};
