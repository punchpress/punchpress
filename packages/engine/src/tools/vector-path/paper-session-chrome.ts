import type paper from "paper";
import type { Editor } from "../../editor";
import { createPaperSessionCurveHighlightsController } from "./paper-session-curve-highlights";
import { createPaperSessionHoverChromeController } from "./paper-session-hover-chrome";
import { createPaperSessionMarqueeController } from "./paper-session-marquee";
import { createPaperSessionPenPreviewController } from "./paper-session-pen-preview";
import { refreshSegmentChrome } from "./paper-session-render";
import {
  getPointSelectionKey,
  isSamePointSelection,
  normalizePointSelections,
} from "./paper-session-selection";
import type { VectorPaperSessionState } from "./paper-session-state";
import { projectPoint, projectVector } from "./paper-session-styles";
import type {
  HoveredPoint,
  PenPreviewState,
  VectorPaperSessionHost,
  VectorPaperSessionSyncOptions,
  VectorPathCursorMode,
  VectorPathPoint,
} from "./types";
import {
  shouldShowBezierHandlesForPoint,
  shouldShowSelectedAnchorForPoint,
} from "./vector-path-selection-chrome";

export interface PaperSessionChromeController {
  applySourceSegmentToPaper: (
    contourIndex: number,
    segmentIndex: number,
    options?: { updateView?: boolean }
  ) => void;
  commitNode: () => void;
  getLocalPoint: (point: paper.Point) => paper.Point | null;
  hideSelectionMarquee: () => void;
  refreshPathSegmentChrome: (
    contourIndex: number,
    segmentIndex: number,
    segment: paper.Segment
  ) => void;
  setActiveCursorCompanionLabel: (text: string | null) => void;
  setActiveCursorMode: (mode: VectorPathCursorMode | null) => void;
  setEndpointDragTarget: (
    target: VectorPaperSessionState["endpointDragTarget"]
  ) => void;
  setHoverCursorMode: (mode: VectorPathCursorMode | null) => void;
  setHoveredPoint: (hoveredPoint: HoveredPoint) => void;
  setSelectedPoint: (point: VectorPaperSessionState["selectedPoint"]) => void;
  setSelectedPoints: (
    points: VectorPaperSessionState["selectedPoints"],
    primaryPoint?: VectorPaperSessionState["selectedPoint"]
  ) => void;
  syncHoveredChrome: () => void;
  syncNode: (options?: VectorPaperSessionSyncOptions) => void;
  syncPreviewPath: (preview: PenPreviewState | null) => void;
  syncSelectionMarquee: () => void;
}

interface CreatePaperSessionChromeControllerOptions {
  editor: Editor;
  host: VectorPaperSessionHost;
  nodeId: string;
  onChange: (
    contours: VectorPaperSessionState["contours"],
    options?: VectorPaperSessionSyncOptions
  ) => void;
  scope: paper.PaperScope;
  state: VectorPaperSessionState;
  syncPathSelection?: boolean;
}

export const createPaperSessionChromeController = ({
  editor,
  host,
  nodeId,
  onChange,
  scope,
  state,
  syncPathSelection = true,
}: CreatePaperSessionChromeControllerOptions): PaperSessionChromeController => {
  const marquee = createPaperSessionMarqueeController(scope, state);
  const curveHighlights = createPaperSessionCurveHighlightsController(
    scope,
    state
  );
  const penPreview = createPaperSessionPenPreviewController(scope, state);

  const setHoverCursorMode = (mode: VectorPathCursorMode | null) => {
    host.setHoverCursorMode(mode);
  };

  const setActiveCursorMode = (mode: VectorPathCursorMode | null) => {
    host.setActiveCursorMode(mode);
  };

  const setActiveCursorCompanionLabel = (text: string | null) => {
    host.setActiveCursorCompanionLabel(text);
    editor.selection.preview.notifyInteractionChanged();
  };

  const getLocalPoint = (point: paper.Point) => {
    return state.inverseMatrix ? state.inverseMatrix.transform(point) : null;
  };

  const refreshPathSegmentChrome = (
    contourIndex: number,
    segmentIndex: number,
    segment: paper.Segment
  ) => {
    const pointSelection = {
      contourIndex,
      segmentIndex,
    };
    const chrome = state.chrome[contourIndex]?.[segmentIndex];

    if (!chrome) {
      return;
    }

    refreshSegmentChrome(
      segment,
      chrome,
      state.styles,
      shouldShowSelectedAnchorForPoint(
        editor,
        nodeId,
        state.selectedPoints,
        state.selectedPoint,
        pointSelection
      ),
      shouldShowBezierHandlesForPoint(
        editor,
        nodeId,
        state.selectedPoint,
        pointSelection
      )
    );
  };

  let hoverChrome: ReturnType<
    typeof createPaperSessionHoverChromeController
  > | null = null;

  const applySourceSegmentToPaper = (
    contourIndex: number,
    segmentIndex: number,
    { updateView = false }: { updateView?: boolean } = {}
  ) => {
    const sourceSegment = state.contours[contourIndex]?.segments[segmentIndex];
    const path = state.paths[contourIndex];
    const segment = path?.segments[segmentIndex];

    if (!(sourceSegment && segment && state.matrix)) {
      return;
    }

    segment.point = projectPoint(state.matrix, sourceSegment.point);
    segment.handleIn = projectVector(state.matrix, sourceSegment.handleIn);
    segment.handleOut = projectVector(state.matrix, sourceSegment.handleOut);

    refreshPathSegmentChrome(contourIndex, segmentIndex, segment);

    if (updateView) {
      hoverChrome?.syncHoveredChrome();
      scope.view.update();
    }
  };

  hoverChrome = createPaperSessionHoverChromeController({
    applySourceSegmentToPaper,
    curveHighlights,
    setActiveCursorCompanionLabel,
    state,
  });

  const setSelectedPoints = (
    points: VectorPaperSessionState["selectedPoints"],
    primaryPoint: VectorPaperSessionState["selectedPoint"] = null
  ) => {
    const normalizedSelection = normalizePointSelections(points, primaryPoint);
    const previousPoints = state.selectedPoints;
    const previousPrimaryPoint = state.selectedPoint;
    const nextPoints = normalizedSelection.points;
    const nextPrimaryPoint = normalizedSelection.primaryPoint;
    const samePrimaryPoint = isSamePointSelection(
      previousPrimaryPoint,
      nextPrimaryPoint
    );
    const samePoints =
      previousPoints.length === nextPoints.length &&
      previousPoints.every((point, index) =>
        isSamePointSelection(point, nextPoints[index])
      );

    if (samePrimaryPoint && samePoints) {
      return;
    }

    state.selectedPoints = nextPoints;
    state.selectedPoint = nextPrimaryPoint;

    const pointsToRefresh = new Map<string, VectorPathPoint>();

    for (const point of [...previousPoints, ...nextPoints]) {
      pointsToRefresh.set(getPointSelectionKey(point), point);
    }

    for (const point of pointsToRefresh.values()) {
      applySourceSegmentToPaper(point.contourIndex, point.segmentIndex);
    }

    if (syncPathSelection) {
      editor.tools.pathEditing.setPoints(nextPoints, nextPrimaryPoint);
    }
    scope.view.update();
  };

  const setSelectedPoint = (
    point: VectorPaperSessionState["selectedPoint"]
  ) => {
    setSelectedPoints(point ? [point] : [], point);
  };

  const commitNode = () => {
    onChange(state.contours, state.pendingSyncOptions || undefined);
    state.pendingSyncOptions = null;
  };

  const syncNode = (options: VectorPaperSessionSyncOptions = {}) => {
    if (state.isGeometryDragging) {
      state.pendingSyncOptions =
        Object.keys(options).length > 0 ? options : state.pendingSyncOptions;
      onChange(state.contours, {
        ...options,
        transient: true,
      });
      return;
    }

    onChange(state.contours, options);
  };

  return {
    applySourceSegmentToPaper,
    commitNode,
    getLocalPoint,
    hideSelectionMarquee: marquee.hideSelectionMarquee,
    refreshPathSegmentChrome,
    setActiveCursorCompanionLabel,
    setActiveCursorMode,
    setEndpointDragTarget: hoverChrome.setEndpointDragTarget,
    setHoverCursorMode,
    setHoveredPoint: hoverChrome.setHoveredPoint,
    setSelectedPoint,
    setSelectedPoints,
    syncHoveredChrome: hoverChrome.syncHoveredChrome,
    syncNode,
    syncPreviewPath: penPreview.syncPreviewPath,
    syncSelectionMarquee: marquee.syncSelectionMarquee,
  };
};
