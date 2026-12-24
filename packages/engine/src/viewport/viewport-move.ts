import { MAX_ZOOM, MIN_ZOOM } from "../constants";
import type { EditorViewport } from "../document";
import type { Editor } from "../editor";
import { clamp } from "../math";
import type { Point, Size } from "../nodes";
import { getDocumentViewport } from "./viewport-fit";

export interface ViewportAttachment {
  getFitArea?: () => Point & Size;
  host: HTMLElement | null;
  viewer: ViewportViewerLike | null;
}

export interface ViewportViewerLike {
  getContainer?: () => HTMLElement | null;
  getContainerHeight?: () => number;
  getContainerWidth?: () => number;
  getScrollLeft: () => number;
  getScrollTop: () => number;
  getZoom?: () => number;
  scrollTo?: (x: number, y: number) => void;
  setTo: (viewport: EditorViewport) => void;
}

export const moveViewportTo = (
  editor: Editor,
  viewport: Partial<EditorViewport>
) => {
  editor.viewport.cancelPendingFocus();

  return applyViewport(editor, viewport);
};

export const applyViewport = (
  editor: Editor,
  viewport: Partial<EditorViewport>
) => {
  const viewer = editor.viewerRef;

  if (!viewer) {
    return false;
  }

  const current = readViewerCamera(editor, editor.viewport.getState());
  const next = {
    x: viewport.x ?? current.x,
    y: viewport.y ?? current.y,
    zoom: clamp(viewport.zoom ?? current.zoom, MIN_ZOOM, MAX_ZOOM),
  };

  if (!isSameCamera(next, current)) {
    editor.viewportApplyDepth += 1;

    try {
      // WARNING: Don't use setTo for a pure move. InfiniteViewer re-applies the zoom and renders three times; scrollTo renders once (2026-10).
      if (next.zoom === current.zoom && viewer.scrollTo) {
        viewer.scrollTo(next.x, next.y);
      } else {
        viewer.setTo(next);
      }
    } finally {
      editor.viewportApplyDepth -= 1;
    }
  }

  publishCamera(editor, readViewerCamera(editor, next));
  return true;
};

export const syncViewportFromViewer = (editor: Editor) => {
  if (!editor.viewerRef || editor.viewport.isApplying()) {
    return false;
  }

  const camera = readViewerCamera(editor, editor.viewport.getState());

  if (isSameCamera(camera, editor.viewport.getState())) {
    return false;
  }

  editor.viewport.setGestureActive(true);
  publishCamera(editor, camera);
  return true;
};

export const focusLoadedDocument = (editor: Editor) => {
  editor.viewport.cancelPendingFocus();
  if (!(editor.viewerRef && editor.hostRef)) {
    editor.pendingDocumentFit = editor.nodes.all.length > 0;
    return;
  }

  const target = getDocumentViewport(editor);
  if (target) {
    applyViewport(editor, target);
  }
};

export const attachViewport = (
  editor: Editor,
  { getFitArea, host, viewer }: ViewportAttachment
) => {
  editor.getViewportFitArea = getFitArea;
  editor.viewerRef = viewer;
  editor.hostRef = host;

  const previous = editor.viewport.getState();
  let target = previous;
  if (editor.pendingDocumentFit && viewer && host) {
    editor.pendingDocumentFit = false;
    target = getDocumentViewport(editor) ?? previous;
  }

  applyViewport(editor, target);
  if (isSameCamera(previous, editor.viewport.getState())) {
    editor.viewport.notifyPresentationChanged();
    editor.onViewportChange?.();
  }
};

export const detachViewport = (
  editor: Editor,
  viewer: ViewportViewerLike | null
) => {
  if (editor.viewerRef !== viewer) {
    return;
  }

  editor.viewport.setInteracting(false);
  editor.getViewportFitArea = undefined;
  editor.viewerRef = null;
  editor.hostRef = null;
};

const publishCamera = (editor: Editor, camera: EditorViewport) => {
  if (editor.viewport.set(camera)) {
    editor.onViewportChange?.();
  }
};

const readViewerCamera = (
  editor: Editor,
  fallback: Partial<EditorViewport>
): EditorViewport => {
  const viewer = editor.viewerRef;

  return {
    x: viewer?.getScrollLeft?.() ?? fallback.x ?? 0,
    y: viewer?.getScrollTop?.() ?? fallback.y ?? 0,
    zoom: viewer?.getZoom?.() ?? fallback.zoom ?? 1,
  };
};

const isSameCamera = (a: EditorViewport, b: EditorViewport) => {
  return a.x === b.x && a.y === b.y && a.zoom === b.zoom;
};
