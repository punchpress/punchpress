import { MAX_ZOOM, MIN_ZOOM } from "../constants";
import type { EditorViewport } from "../document/state/store/editor-store-types";
import type { Editor } from "../editor";
import { clamp } from "../nodes/primitives/math";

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
  editor.cancelPendingViewportFocus();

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

  const current = readViewerCamera(editor, editor.viewport);
  const next = {
    x: viewport.x ?? current.x,
    y: viewport.y ?? current.y,
    zoom: clamp(viewport.zoom ?? current.zoom, MIN_ZOOM, MAX_ZOOM),
  };

  if (!isSameCamera(next, current)) {
    editor.viewportApplyDepth += 1;

    try {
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
  if (!editor.viewerRef || editor.isApplyingViewport()) {
    return false;
  }

  const camera = readViewerCamera(editor, editor.viewport);

  if (isSameCamera(camera, editor.viewport)) {
    return false;
  }

  editor.setViewportGestureActive(true);
  publishCamera(editor, camera);
  return true;
};

export const attachViewport = (
  editor: Editor,
  {
    host,
    viewer,
  }: { host: HTMLElement | null; viewer: ViewportViewerLike | null }
) => {
  editor.viewerRef = viewer;
  editor.hostRef = host;
  applyViewport(editor, editor.viewport);
  editor.notifyViewportPresentationChanged();
  editor.onViewportChange?.();
};

export const detachViewport = (
  editor: Editor,
  viewer: ViewportViewerLike | null
) => {
  if (editor.viewerRef !== viewer) {
    return;
  }

  editor.setViewportInteracting(false);
  editor.viewerRef = null;
  editor.hostRef = null;
};

const publishCamera = (editor: Editor, camera: EditorViewport) => {
  if (editor.setViewport(camera)) {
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
