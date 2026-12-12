import type paper from "paper";
import {
  createPreviewAnchorItem,
  createPreviewHandleItem,
  createPreviewHandleLine,
} from "./paper-session-render";
import type { VectorPaperSessionState } from "./paper-session-state";
import {
  getZeroPoint,
  PREVIEW_DASH_ARRAY,
  projectPoint,
  projectVector,
} from "./paper-session-styles";
import {
  getPenPreviewEndpoint,
  getPenPreviewHandleIn,
  getPenPreviewHandleOut,
  shouldShowPenPreviewGhostAnchor,
  shouldShowPenPreviewHandles,
} from "./pen-preview";
import type { PenPreviewState } from "./types";

export interface PaperSessionPenPreviewController {
  syncPreviewPath: (preview: PenPreviewState | null) => void;
}

export const createPaperSessionPenPreviewController = (
  scope: paper.PaperScope,
  state: VectorPaperSessionState
): PaperSessionPenPreviewController => {
  const ensurePreviewChrome = () => {
    if (!state.previewPath) {
      state.previewPath = new scope.Path({
        dashArray: PREVIEW_DASH_ARRAY,
        fillColor: null,
        insert: true,
        strokeCap: "round",
        strokeJoin: "round",
        strokeWidth: state.styles.indicatorWidthPx,
        visible: false,
      });
      state.previewPath.sendToBack();
    }

    if (!state.previewAnchor) {
      state.previewAnchor = createPreviewAnchorItem(
        scope,
        state.styles,
        getZeroPoint()
      );
    }

    if (!state.previewHandleIn) {
      state.previewHandleIn = createPreviewHandleItem(
        scope,
        state.styles,
        getZeroPoint()
      );
    }

    if (!state.previewHandleOut) {
      state.previewHandleOut = createPreviewHandleItem(
        scope,
        state.styles,
        getZeroPoint()
      );
    }

    if (!state.previewHandleInLine) {
      state.previewHandleInLine = createPreviewHandleLine(
        scope,
        state.styles,
        getZeroPoint()
      );
    }

    if (!state.previewHandleOutLine) {
      state.previewHandleOutLine = createPreviewHandleLine(
        scope,
        state.styles,
        getZeroPoint()
      );
    }
  };

  const stylePreviewChrome = () => {
    if (!(
      state.previewPath &&
      state.previewAnchor &&
      state.previewHandleIn &&
      state.previewHandleOut &&
      state.previewHandleInLine &&
      state.previewHandleOutLine
    )) {
      return;
    }

    const previewStroke = state.styles.selected.clone();
    previewStroke.alpha = 0.75;
    state.previewPath.strokeColor = previewStroke;

    const anchorFill = state.styles.surface.clone();
    anchorFill.alpha = 0.65;
    const anchorStroke = state.styles.selected.clone();
    anchorStroke.alpha = 0.7;
    state.previewAnchor.fillColor = anchorFill;
    state.previewAnchor.strokeColor = anchorStroke;

    const handleInFill = state.styles.selected.clone();
    handleInFill.alpha = 1;
    state.previewHandleIn.fillColor = handleInFill;

    const handleOutFill = state.styles.selected.clone();
    handleOutFill.alpha = 1;
    state.previewHandleOut.fillColor = handleOutFill;

    const handleInLineStroke = state.styles.selected.clone();
    handleInLineStroke.alpha = 0.5;
    state.previewHandleInLine.strokeColor = handleInLineStroke;

    const handleOutLineStroke = state.styles.selected.clone();
    handleOutLineStroke.alpha = 0.5;
    state.previewHandleOutLine.strokeColor = handleOutLineStroke;
  };

  const hidePreviewChrome = () => {
    if (state.previewPath) {
      state.previewPath.visible = false;
    }

    if (state.previewAnchor) {
      state.previewAnchor.visible = false;
    }

    if (state.previewHandleIn) {
      state.previewHandleIn.visible = false;
    }

    if (state.previewHandleOut) {
      state.previewHandleOut.visible = false;
    }

    if (state.previewHandleInLine) {
      state.previewHandleInLine.visible = false;
    }

    if (state.previewHandleOutLine) {
      state.previewHandleOutLine.visible = false;
    }
  };

  const syncPreviewPath = (preview: PenPreviewState | null) => {
    ensurePreviewChrome();
    stylePreviewChrome();

    if (!(
      preview &&
      state.matrix &&
      state.previewPath &&
      state.previewAnchor &&
      state.previewHandleIn &&
      state.previewHandleOut &&
      state.previewHandleInLine &&
      state.previewHandleOutLine
    )) {
      hidePreviewChrome();
      return;
    }

    const contour = state.contours[preview.contourIndex];

    if (!(contour && contour.segments.length > 0 && !contour.closed)) {
      hidePreviewChrome();
      return;
    }

    const lastSegment = contour.segments.at(-1);

    if (!lastSegment) {
      hidePreviewChrome();
      return;
    }

    const endpoint = getPenPreviewEndpoint(contour, preview);

    if (!endpoint) {
      hidePreviewChrome();
      return;
    }

    const handleIn = getPenPreviewHandleIn(contour, preview) || {
      x: 0,
      y: 0,
    };
    const handleOut = getPenPreviewHandleOut(preview) || { x: 0, y: 0 };

    state.previewPath.removeSegments();
    state.previewPath.add(
      new scope.Segment(
        projectPoint(state.matrix, lastSegment.point),
        getZeroPoint(),
        projectVector(state.matrix, lastSegment.handleOut)
      )
    );
    state.previewPath.add(
      new scope.Segment(
        projectPoint(state.matrix, endpoint),
        projectVector(state.matrix, handleIn),
        getZeroPoint()
      )
    );
    state.previewPath.visible = true;

    const previewAnchorPoint = projectPoint(state.matrix, endpoint);
    const previewHandleInPoint = previewAnchorPoint.add(
      projectVector(state.matrix, handleIn)
    );
    const previewHandleOutPoint = previewAnchorPoint.add(
      projectVector(state.matrix, handleOut)
    );
    const shouldShowPreviewHandles = shouldShowPenPreviewHandles(preview);

    state.previewAnchor.position = previewAnchorPoint;
    state.previewAnchor.visible = shouldShowPenPreviewGhostAnchor(preview);
    state.previewHandleIn.position = previewHandleInPoint;
    state.previewHandleIn.visible = shouldShowPreviewHandles;
    state.previewHandleOut.position = previewHandleOutPoint;
    state.previewHandleOut.visible = shouldShowPreviewHandles;

    const inLineStart = state.previewHandleInLine.segments[0];
    const inLineEnd = state.previewHandleInLine.segments[1];
    if (inLineStart && inLineEnd) {
      inLineStart.point = previewAnchorPoint;
      inLineEnd.point = previewHandleInPoint;
    }
    state.previewHandleInLine.visible = shouldShowPreviewHandles;

    const outLineStart = state.previewHandleOutLine.segments[0];
    const outLineEnd = state.previewHandleOutLine.segments[1];
    if (outLineStart && outLineEnd) {
      outLineStart.point = previewAnchorPoint;
      outLineEnd.point = previewHandleOutPoint;
    }
    state.previewHandleOutLine.visible = shouldShowPreviewHandles;
  };

  return {
    syncPreviewPath,
  };
};
