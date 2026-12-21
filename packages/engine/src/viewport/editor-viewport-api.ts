import {
  ARTBOARD_HEIGHT,
  ARTBOARD_WIDTH,
  MAX_ZOOM,
  MIN_ZOOM,
} from "../constants";
import type { EditorViewport } from "../document";
import type { Editor } from "../editor";
import type { Bounds, BoundsEdges, Point } from "../nodes";
import {
  beginContinuousZoom,
  type ContinuousZoomEndReason,
  type ContinuousZoomOwner,
  type ContinuousZoomSession,
  endContinuousZoom,
  interruptContinuousZoom,
  subscribeContinuousZoom,
} from "./continuous-zoom";
import { createNavigation } from "./navigation";
import { getPixelGridTarget, type PixelGridTarget } from "./pixel-grid-target";
import type { FocusViewportOptions } from "./viewport-fit";
import {
  cancelPendingViewportFocus,
  focusCanvasBoundsInViewport,
  scheduleViewportFocus,
  zoomIn,
  zoomOut,
  zoomTo,
} from "./viewport-focus";
import {
  attachViewport,
  detachViewport,
  focusLoadedDocument,
  type ViewportAttachment,
  moveViewportTo,
  syncViewportFromViewer,
  type ViewportViewerLike,
} from "./viewport-move";
import {
  getViewportCenter,
  getViewportWorldBounds,
  setViewport,
  syncViewportInteraction,
} from "./viewport-queries";
import { zoomAt, zoomViewportFromWheel } from "./viewport-wheel-zoom";

export interface EditorViewportApi extends ReturnType<typeof createNavigation> {
  attach(refs: ViewportAttachment): void;
  fitDocument(): void;
  beginContinuousZoom(owner: ContinuousZoomOwner): ContinuousZoomSession;
  cancelPendingFocus(): void;
  readonly continuousZoom: ContinuousZoomSession | null;
  detach(viewer: ViewportViewerLike | null): void;
  endContinuousZoom(
    session: ContinuousZoomSession | null,
    reason?: ContinuousZoomEndReason
  ): boolean;
  focusBounds(
    bounds: BoundsEdges | null | undefined,
    options?: FocusViewportOptions
  ): void;
  getCenter(): Point | null;
  getContinuousZoomExactRenderRevision(): number;
  getDefaultCenter(): Point;
  getPixelGridTarget(): PixelGridTarget | null;
  getPresentationRevision(): number;
  getState(): EditorViewport;
  getWorldBounds(): Bounds | null;
  interruptContinuousZoom(reason: ContinuousZoomEndReason): boolean;
  isApplying(): boolean;
  readonly isInteracting: boolean;
  readonly maxZoom: number;
  readonly minZoom: number;
  moveTo(viewport: Partial<EditorViewport>): boolean;
  notifyPresentationChanged(): void;
  scheduleFocus(
    nodeIds: readonly string[],
    options?: FocusViewportOptions
  ): void;
  set(viewport: Partial<EditorViewport>): boolean;
  setGestureActive(isGestureActive: boolean): void;
  setInteracting(isInteracting: boolean): void;
  setZoom(zoom: number): void;
  subscribeContinuousZoom(listener: () => void): () => void;
  subscribePresentation(listener: () => void): () => void;
  syncFromViewer(): boolean;
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
  zoomAt(clientX: number, clientY: number, zoom: number): boolean;
  zoomFromWheel(options: {
    clientX: number;
    clientY: number;
    deltaY: number;
  }): boolean;
  zoomIn(): void;
  zoomOut(): void;
  zoomTo(zoom: number, options?: { continuous?: boolean }): boolean;
}

export const createEditorViewportApi = (editor: Editor): EditorViewportApi => {
  const api: EditorViewportApi = {
    ...createNavigation(editor),
    get x() {
      return editor.viewportState.x;
    },

    get y() {
      return editor.viewportState.y;
    },

    get zoom() {
      return editor.viewportState.zoom;
    },

    get minZoom() {
      return MIN_ZOOM;
    },

    get maxZoom() {
      return MAX_ZOOM;
    },

    get isInteracting() {
      return editor.viewportHeld || editor.viewportGestureActive;
    },

    get continuousZoom() {
      return editor.continuousZoomState.active;
    },

    getState() {
      return editor.viewportState;
    },

    getDefaultCenter() {
      return {
        x: ARTBOARD_WIDTH / 2,
        y: ARTBOARD_HEIGHT / 2,
      };
    },

    getPixelGridTarget() {
      return getPixelGridTarget(editor);
    },

    setInteracting(isInteracting) {
      const wasInteracting = api.isInteracting;
      editor.viewportHeld = isInteracting;

      if (!isInteracting) {
        editor.viewportGestureActive = false;
      }

      syncViewportInteraction(editor, wasInteracting);
    },

    setGestureActive(isGestureActive) {
      const wasInteracting = api.isInteracting;
      editor.viewportGestureActive = isGestureActive;
      syncViewportInteraction(editor, wasInteracting);
    },

    isApplying() {
      return editor.viewportApplyDepth > 0;
    },

    fitDocument() {
      focusLoadedDocument(editor);
    },
    attach(refs) {
      attachViewport(editor, refs);
    },

    detach(viewer) {
      if (editor.viewerRef === viewer) {
        api.interruptContinuousZoom("unmount");
      }

      detachViewport(editor, viewer);
    },

    syncFromViewer() {
      return syncViewportFromViewer(editor);
    },

    notifyPresentationChanged() {
      editor.viewportPresentationRevision += 1;

      for (const listener of editor.viewportPresentationListeners) {
        listener();
      }

      editor.notifyChange();
    },

    getPresentationRevision() {
      return editor.viewportPresentationRevision;
    },

    subscribePresentation(listener) {
      editor.viewportPresentationListeners.add(listener);

      return () => {
        editor.viewportPresentationListeners.delete(listener);
      };
    },

    setZoom(zoom) {
      api.set({ zoom });
    },

    set(viewport) {
      return setViewport(editor, viewport);
    },

    zoomIn() {
      api.interruptContinuousZoom("discrete-zoom");
      zoomIn(editor);
    },

    zoomOut() {
      api.interruptContinuousZoom("discrete-zoom");
      zoomOut(editor);
    },

    zoomTo(zoom, { continuous = false } = {}) {
      if (!continuous) {
        api.interruptContinuousZoom("discrete-zoom");
      }

      return zoomTo(editor, zoom);
    },

    getContinuousZoomExactRenderRevision() {
      return editor.continuousZoomState.exactRenderRevision;
    },

    beginContinuousZoom(owner) {
      return beginContinuousZoom(editor.continuousZoomState, owner);
    },

    endContinuousZoom(session, reason = "end") {
      return endContinuousZoom(editor.continuousZoomState, session, reason);
    },

    interruptContinuousZoom(reason) {
      return interruptContinuousZoom(editor.continuousZoomState, reason);
    },

    subscribeContinuousZoom(listener) {
      return subscribeContinuousZoom(editor.continuousZoomState, listener);
    },

    moveTo(viewport) {
      return moveViewportTo(editor, viewport);
    },

    getCenter() {
      return getViewportCenter(editor);
    },

    getWorldBounds() {
      return getViewportWorldBounds(editor);
    },

    zoomAt(x, y, zoom) {
      return zoomAt(editor, x, y, zoom);
    },
    zoomFromWheel(options) {
      api.stopFlight();
      return zoomViewportFromWheel(editor, options);
    },

    cancelPendingFocus() {
      api.stopFlight();
      cancelPendingViewportFocus(editor);
    },

    scheduleFocus(nodeIds, options = {}) {
      api.stopFlight();
      scheduleViewportFocus(editor, nodeIds, options);
    },

    focusBounds(bounds, options) {
      focusCanvasBoundsInViewport(editor, bounds, options);
    },
  };

  return api;
};
