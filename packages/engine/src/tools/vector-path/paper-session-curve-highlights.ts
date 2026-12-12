import type { VectorSegmentDocument } from "@punchpress/punch-schema";
import type paper from "paper";
import type { VectorPaperSessionState } from "./paper-session-state";
import { projectPoint, projectVector } from "./paper-session-styles";
import type { VectorCornerCurveSegment, VectorMatrix2D } from "./types";
import {
  getHoveredVectorCornerCurveSegment,
  getMaxedVectorCornerCurveSegments,
  getVectorCornerCurveSegmentsForPoints,
} from "./vector-corner-radius-points";

const HOVERED_CORNER_CURVE_FALLBACK_STROKE_WIDTH_PX = 12;
const MAXED_CORNER_INNER_STROKE_SCALE = 0.78;
const MAXED_CORNER_OUTER_STROKE_PX = 6;

const getRenderedStrokeWidthPx = (matrix: VectorMatrix2D, strokeWidth = 0) => {
  const projectedXScale = Math.hypot(matrix.a, matrix.b);
  const projectedYScale = Math.hypot(matrix.c, matrix.d);
  const averageScale = (projectedXScale + projectedYScale) / 2;

  if (
    !Number.isFinite(averageScale) ||
    averageScale <= 0 ||
    !(strokeWidth > 0)
  ) {
    return HOVERED_CORNER_CURVE_FALLBACK_STROKE_WIDTH_PX;
  }

  return strokeWidth * averageScale;
};

const addProjectedSegmentPair = (
  scope: paper.PaperScope,
  path: paper.Path,
  matrix: VectorMatrix2D,
  segments: {
    endSegment: VectorSegmentDocument;
    startSegment: VectorSegmentDocument;
  }
) => {
  path.add(
    new scope.Segment(
      projectPoint(matrix, segments.startSegment.point),
      projectVector(matrix, segments.startSegment.handleIn),
      projectVector(matrix, segments.startSegment.handleOut)
    )
  );
  path.add(
    new scope.Segment(
      projectPoint(matrix, segments.endSegment.point),
      projectVector(matrix, segments.endSegment.handleIn),
      projectVector(matrix, segments.endSegment.handleOut)
    )
  );
};

export interface PaperSessionCurveHighlightsController {
  syncCurveHighlightsAndUpdate: () => void;
}

export const createPaperSessionCurveHighlightsController = (
  scope: paper.PaperScope,
  state: VectorPaperSessionState
): PaperSessionCurveHighlightsController => {
  const ensureHoveredCurvePath = () => {
    if (state.hoveredCurvePath) {
      return state.hoveredCurvePath;
    }

    const strokeColor = state.styles.selected.clone();
    strokeColor.alpha = 0.7;

    const path = new scope.Path({
      fillColor: null,
      insert: true,
      strokeCap: "round",
      strokeColor,
      strokeJoin: "round",
      strokeWidth: HOVERED_CORNER_CURVE_FALLBACK_STROKE_WIDTH_PX,
      visible: false,
    });

    state.hoveredCurvePath = path;
    return path;
  };

  const clearPaths = (paths: paper.Path[]) => {
    for (const path of paths) {
      path.remove();
    }
  };

  const getSourceSegmentsForCurveHighlight = (
    curveSegment: VectorCornerCurveSegment
  ) => {
    const contour = state.contours[curveSegment.contourIndex];
    const startSegment =
      curveSegment.startSegment ??
      (typeof curveSegment.startIndex === "number"
        ? contour?.segments?.[curveSegment.startIndex]
        : null);
    const endSegment =
      curveSegment.endSegment ??
      (typeof curveSegment.endIndex === "number"
        ? contour?.segments?.[curveSegment.endIndex]
        : null);

    return startSegment && endSegment ? { endSegment, startSegment } : null;
  };

  const createCurveHighlightPath = (
    curveSegment: VectorCornerCurveSegment,
    strokeColor: paper.Color,
    strokeWidth: number
  ) => {
    const matrix = state.matrix;
    const segments = matrix
      ? getSourceSegmentsForCurveHighlight(curveSegment)
      : null;

    if (!(matrix && segments)) {
      return null;
    }

    const path = new scope.Path({
      fillColor: null,
      insert: true,
      strokeCap: "round",
      strokeColor,
      strokeJoin: "round",
      strokeWidth,
    });

    addProjectedSegmentPair(scope, path, matrix, segments);
    return path;
  };

  const syncActiveCurveHighlights = () => {
    clearPaths(state.activeCurvePaths);
    state.activeCurvePaths = [];

    if (!(state.activeDragSession && state.matrix)) {
      return;
    }

    const activeSegments = getVectorCornerCurveSegmentsForPoints(
      state.contours,
      state.activeDragSession.adjustedPoints,
      state.cornerCurveSegments
    );
    const strokeColor = state.styles.selected.clone();
    strokeColor.alpha = 0.7;
    const strokeWidth = getRenderedStrokeWidthPx(
      state.matrix,
      state.nodeStrokeWidth
    );

    state.activeCurvePaths = activeSegments.flatMap((curveSegment) => {
      const path = createCurveHighlightPath(
        curveSegment,
        strokeColor.clone(),
        strokeWidth
      );
      return path ? [path] : [];
    });
  };

  const syncMaxedCurveHighlights = () => {
    const maxedSegments = getMaxedVectorCornerCurveSegments(
      state.contours,
      state.selectedPoints,
      state.activeDragSession?.maxRadius ?? null,
      state.activeDragSession,
      state.cornerCurveSegments
    );

    clearPaths(state.maxedCurvePaths);
    state.maxedCurvePaths = [];

    const matrix = state.matrix;

    if (!(state.activeDragSession && maxedSegments.length > 0 && matrix)) {
      return;
    }

    state.maxedCurvePaths = maxedSegments.flatMap((maxedSegment) => {
      const segments = getSourceSegmentsForCurveHighlight(maxedSegment);

      if (!segments) {
        return [];
      }

      const renderedStrokeWidth = getRenderedStrokeWidthPx(
        matrix,
        state.nodeStrokeWidth
      );
      const outerPath = new scope.Path({
        fillColor: null,
        insert: true,
        strokeCap: "round",
        strokeColor: state.styles.warningSoft.clone(),
        strokeJoin: "round",
        strokeWidth: renderedStrokeWidth + MAXED_CORNER_OUTER_STROKE_PX,
      });
      const innerPath = new scope.Path({
        fillColor: null,
        insert: true,
        strokeCap: "round",
        strokeColor: state.styles.warningStrong.clone(),
        strokeJoin: "round",
        strokeWidth: Math.max(
          4,
          renderedStrokeWidth * MAXED_CORNER_INNER_STROKE_SCALE
        ),
      });

      addProjectedSegmentPair(scope, outerPath, matrix, segments);
      addProjectedSegmentPair(scope, innerPath, matrix, segments);
      return [outerPath, innerPath];
    });
  };

  const syncHoveredCurveHighlight = () => {
    if (state.activeDragSession) {
      if (state.hoveredCurvePath) {
        state.hoveredCurvePath.visible = false;
      }
      return;
    }

    const hoveredSegment = getHoveredVectorCornerCurveSegment(
      state.contours,
      state.hoveredCornerHandlePoint,
      state.cornerCurveSegments
    );
    const matrix = state.matrix;
    const segments =
      hoveredSegment && matrix
        ? getSourceSegmentsForCurveHighlight(hoveredSegment)
        : null;

    if (!(matrix && segments)) {
      if (state.hoveredCurvePath) {
        state.hoveredCurvePath.visible = false;
      }
      return;
    }

    const path = ensureHoveredCurvePath();
    path.strokeWidth = getRenderedStrokeWidthPx(matrix, state.nodeStrokeWidth);
    path.removeSegments();
    addProjectedSegmentPair(scope, path, matrix, segments);
    path.visible = true;
  };

  const syncCurveHighlightsAndUpdate = () => {
    syncActiveCurveHighlights();
    syncMaxedCurveHighlights();
    syncHoveredCurveHighlight();
    scope.view.update();
  };

  return {
    syncCurveHighlightsAndUpdate,
  };
};
