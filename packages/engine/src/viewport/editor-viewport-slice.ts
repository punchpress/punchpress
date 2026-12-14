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
  beginContinuousZoom as beginEditorContinuousZoom,
  type ContinuousZoomEndReason,
  type ContinuousZoomOwner,
  type ContinuousZoomSession,
  endContinuousZoom as endEditorContinuousZoom,
  interruptContinuousZoom as interruptEditorContinuousZoom,
  subscribeContinuousZoom as subscribeEditorContinuousZoom,
} from "./continuous-zoom";
import {
  getPixelGridTarget as getEditorPixelGridTarget,
  type PixelGridTarget,
} from "./pixel-grid-target";
import {
  cancelPendingViewportFocus as cancelEditorPendingViewportFocus,
  focusCanvasBoundsInViewport as focusEditorCanvasBoundsInViewport,
  type FocusViewportOptions,
  scheduleViewportFocus as scheduleEditorViewportFocus,
  zoomIn as zoomEditorIn,
  zoomOut as zoomEditorOut,
  zoomTo as zoomEditorTo,
} from "./viewport-focus";
import {
  attachViewport as attachEditorViewport,
  detachViewport as detachEditorViewport,
  moveViewportTo as moveEditorViewportTo,
  syncViewportFromViewer as syncEditorViewportFromViewer,
  type ViewportViewerLike,
} from "./viewport-move";
import {
  getViewportCenter as getEditorViewportCenter,
  getViewportWorldBounds as getEditorViewportWorldBounds,
  setViewport as setEditorViewport,
} from "./viewport-queries";
import { zoomViewportFromWheel as zoomEditorViewportFromWheel } from "./viewport-wheel-zoom";

export interface EditorViewportSlice {
  attachViewport(refs: {
    host: HTMLElement | null;
    viewer: ViewportViewerLike | null;
  }): void;
  beginContinuousZoom(owner: ContinuousZoomOwner): ContinuousZoomSession;
  cancelPendingViewportFocus(): void;
  readonly continuousZoom: ContinuousZoomSession | null;
  detachViewport(viewer: ViewportViewerLike | null): void;
  endContinuousZoom(
    session: ContinuousZoomSession | null,
    reason?: ContinuousZoomEndReason
  ): boolean;
  focusCanvasBounds(
    bounds: BoundsEdges | null | undefined,
    options?: FocusViewportOptions
  ): void;
  getContinuousZoomExactRenderRevision(): number;
  getDefaultViewportCenter(): Point;
  getPixelGridTarget(): PixelGridTarget | null;
  getViewportCenter(): Point | null;
  getViewportPresentationRevision(): number;
  getViewportWorldBounds(): Bounds | null;
  interruptContinuousZoom(reason: ContinuousZoomEndReason): boolean;
  isApplyingViewport(): boolean;
  readonly maxZoom: number;
  readonly minZoom: number;
  moveViewportTo(viewport: Partial<EditorViewport>): boolean;
  notifyViewportPresentationChanged(): void;
  scheduleViewportFocus(
    nodeIds: readonly string[],
    options?: FocusViewportOptions
  ): void;
  setViewport(viewport: Partial<EditorViewport>): boolean;
  setViewportGestureActive(isGestureActive: boolean): void;
  setViewportInteracting(isViewportInteracting: boolean): void;
  setViewportZoom(zoom: number): void;
  subscribeContinuousZoom(listener: () => void): () => void;
  subscribeViewportPresentation(listener: () => void): () => void;
  syncViewportFromViewer(): boolean;
  syncViewportInteraction(wasInteracting: boolean): void;
  readonly viewport: EditorViewport;
  readonly viewportInteracting: boolean;
  readonly zoom: number;
  zoomIn(): void;
  zoomOut(): void;
  zoomTo(zoom: number, options?: { continuous?: boolean }): boolean;
  zoomViewportFromWheel(options: {
    clientX: number;
    clientY: number;
    deltaY: number;
  }): boolean;
}

export const editorViewportSlice: EditorViewportSlice & ThisType<Editor> = {
  get zoom() {
    return this.viewportState.zoom;
  },

  get minZoom() {
    return MIN_ZOOM;
  },

  get maxZoom() {
    return MAX_ZOOM;
  },

  getDefaultViewportCenter() {
    return {
      x: ARTBOARD_WIDTH / 2,
      y: ARTBOARD_HEIGHT / 2,
    };
  },

  getPixelGridTarget() {
    return getEditorPixelGridTarget(this);
  },

  get viewport() {
    return this.viewportState;
  },

  get viewportInteracting() {
    return this.viewportHeld || this.viewportGestureActive;
  },

  setViewportInteracting(isViewportInteracting) {
    const wasInteracting = this.viewportInteracting;

    this.viewportHeld = isViewportInteracting;

    if (!isViewportInteracting) {
      this.viewportGestureActive = false;
    }

    this.syncViewportInteraction(wasInteracting);
  },

  setViewportGestureActive(isGestureActive) {
    const wasInteracting = this.viewportInteracting;

    this.viewportGestureActive = isGestureActive;
    this.syncViewportInteraction(wasInteracting);
  },

  syncViewportInteraction(wasInteracting) {
    const isInteracting = this.viewportInteracting;

    if (wasInteracting === isInteracting) {
      return;
    }

    const storeViewport = this.getState().viewport;
    const viewport = this.viewportState;

    if (
      !isInteracting &&
      (storeViewport.x !== viewport.x ||
        storeViewport.y !== viewport.y ||
        storeViewport.zoom !== viewport.zoom)
    ) {
      this.getState().setViewport(viewport);
    }

    this.notifyInteractionPreviewChanged();
  },

  isApplyingViewport() {
    return this.viewportApplyDepth > 0;
  },

  attachViewport(refs) {
    attachEditorViewport(this, refs);
  },

  detachViewport(viewer) {
    if (this.viewerRef === viewer) {
      this.interruptContinuousZoom("unmount");
    }

    detachEditorViewport(this, viewer);
  },

  syncViewportFromViewer() {
    return syncEditorViewportFromViewer(this);
  },

  notifyViewportPresentationChanged() {
    this.viewportPresentationRevision += 1;

    for (const listener of this.viewportPresentationListeners) {
      listener();
    }
    this.notifyChange();
  },

  getViewportPresentationRevision() {
    return this.viewportPresentationRevision;
  },

  subscribeViewportPresentation(listener) {
    this.viewportPresentationListeners.add(listener);

    return () => {
      this.viewportPresentationListeners.delete(listener);
    };
  },

  setViewportZoom(zoom) {
    this.setViewport({ zoom });
  },

  setViewport(viewport) {
    return setEditorViewport(this, viewport);
  },

  zoomIn() {
    this.interruptContinuousZoom("discrete-zoom");
    zoomEditorIn(this);
  },

  zoomOut() {
    this.interruptContinuousZoom("discrete-zoom");
    zoomEditorOut(this);
  },

  zoomTo(zoom, { continuous = false } = {}) {
    if (!continuous) {
      this.interruptContinuousZoom("discrete-zoom");
    }

    return zoomEditorTo(this, zoom);
  },

  get continuousZoom() {
    return this.continuousZoomState.active;
  },

  getContinuousZoomExactRenderRevision() {
    return this.continuousZoomState.exactRenderRevision;
  },

  beginContinuousZoom(owner) {
    return beginEditorContinuousZoom(this.continuousZoomState, owner);
  },

  endContinuousZoom(session, reason = "end") {
    return endEditorContinuousZoom(this.continuousZoomState, session, reason);
  },

  interruptContinuousZoom(reason) {
    return interruptEditorContinuousZoom(this.continuousZoomState, reason);
  },

  subscribeContinuousZoom(listener) {
    return subscribeEditorContinuousZoom(this.continuousZoomState, listener);
  },

  moveViewportTo(viewport) {
    return moveEditorViewportTo(this, viewport);
  },

  getViewportCenter() {
    return getEditorViewportCenter(this);
  },

  getViewportWorldBounds() {
    return getEditorViewportWorldBounds(this);
  },

  zoomViewportFromWheel(options) {
    return zoomEditorViewportFromWheel(this, options);
  },

  cancelPendingViewportFocus() {
    cancelEditorPendingViewportFocus(this);
  },

  scheduleViewportFocus(nodeIds, options = {}) {
    scheduleEditorViewportFocus(this, nodeIds, options);
  },

  focusCanvasBounds(bounds, options) {
    focusEditorCanvasBoundsInViewport(this, bounds, options);
  },
};
