import {
  applyVectorEndpointDragTargetChrome,
  getVectorEndpointDragCursorCompanion,
} from "./endpoint-drag-feedback";
import type { PaperSessionCurveHighlightsController } from "./paper-session-curve-highlights";
import type { VectorSegmentChrome } from "./paper-session-render";
import { getPointSelectionKey } from "./paper-session-selection";
import type { VectorPaperSessionState } from "./paper-session-state";
import type { HoveredPoint, VectorPathPoint } from "./types";

interface CreatePaperSessionHoverChromeControllerOptions {
  applySourceSegmentToPaper: (
    contourIndex: number,
    segmentIndex: number,
    options?: { updateView?: boolean }
  ) => void;
  curveHighlights: PaperSessionCurveHighlightsController;
  setActiveCursorCompanionLabel: (text: string | null) => void;
  state: VectorPaperSessionState;
}

export interface PaperSessionHoverChromeController {
  setEndpointDragTarget: (
    target: VectorPaperSessionState["endpointDragTarget"]
  ) => void;
  setHoveredPoint: (hoveredPoint: HoveredPoint) => void;
  syncHoveredChrome: () => void;
}

export const createPaperSessionHoverChromeController = ({
  applySourceSegmentToPaper,
  curveHighlights,
  setActiveCursorCompanionLabel,
  state,
}: CreatePaperSessionHoverChromeControllerOptions): PaperSessionHoverChromeController => {
  const highlightHoveredAnchor = (
    chrome: VectorSegmentChrome,
    hoveredPoint: VectorPathPoint
  ) => {
    const endpointDragTarget = state.endpointDragTarget;
    const isEndpointDragTarget =
      endpointDragTarget?.contourIndex === hoveredPoint.contourIndex &&
      endpointDragTarget?.segmentIndex === hoveredPoint.segmentIndex;

    if (isEndpointDragTarget) {
      applyVectorEndpointDragTargetChrome(chrome, state.styles);
      return;
    }

    chrome.anchorHalo.visible = true;
  };

  const syncHoveredChrome = () => {
    for (const contourChrome of state.chrome) {
      for (const chrome of contourChrome) {
        chrome.anchorHalo.visible = false;
        chrome.handleInHalo.visible = false;
        chrome.handleOutHalo.visible = false;
      }
    }

    const hoveredPoint = state.isPanning
      ? null
      : state.hoveredPoint || state.penHover;

    if (!hoveredPoint) {
      curveHighlights.syncCurveHighlightsAndUpdate();
      return;
    }

    const chrome =
      state.chrome[hoveredPoint.contourIndex]?.[hoveredPoint.segmentIndex];

    if (!chrome) {
      curveHighlights.syncCurveHighlightsAndUpdate();
      return;
    }

    if (hoveredPoint.role === "anchor") {
      highlightHoveredAnchor(chrome, hoveredPoint);
      curveHighlights.syncCurveHighlightsAndUpdate();
      return;
    }

    if (hoveredPoint.role === "handle-in" && chrome.handleIn.visible) {
      chrome.handleInHalo.visible = true;
      curveHighlights.syncCurveHighlightsAndUpdate();
      return;
    }

    if (hoveredPoint.role === "handle-out" && chrome.handleOut.visible) {
      chrome.handleOutHalo.visible = true;
    }

    curveHighlights.syncCurveHighlightsAndUpdate();
  };

  const setHoveredPoint = (hoveredPoint: HoveredPoint) => {
    const current = state.hoveredPoint;
    const isSameHoveredPoint =
      current?.contourIndex === hoveredPoint?.contourIndex &&
      current?.segmentIndex === hoveredPoint?.segmentIndex &&
      current?.role === hoveredPoint?.role;

    if (isSameHoveredPoint) {
      return;
    }

    state.hoveredPoint = hoveredPoint;
    syncHoveredChrome();
  };

  const setEndpointDragTarget = (
    target: VectorPaperSessionState["endpointDragTarget"]
  ) => {
    const current = state.endpointDragTarget;
    const isSameTarget =
      current?.behavior === target?.behavior &&
      current?.contourIndex === target?.contourIndex &&
      current?.segmentIndex === target?.segmentIndex;

    if (isSameTarget) {
      return;
    }

    state.endpointDragTarget = target;
    setActiveCursorCompanionLabel(
      getVectorEndpointDragCursorCompanion(target)?.text || null
    );

    const pointsToRefresh = new Map<string, VectorPathPoint>();

    for (const point of [current, target]) {
      if (!point) {
        continue;
      }

      pointsToRefresh.set(getPointSelectionKey(point), point);
    }

    for (const point of pointsToRefresh.values()) {
      applySourceSegmentToPaper(point.contourIndex, point.segmentIndex);
    }

    setHoveredPoint(
      target
        ? {
            contourIndex: target.contourIndex,
            role: "anchor",
            segmentIndex: target.segmentIndex,
          }
        : null
    );
  };

  return {
    setEndpointDragTarget,
    setHoveredPoint,
    syncHoveredChrome,
  };
};
