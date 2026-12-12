import type paper from "paper";
import { offsetEditablePathPoints } from "../../document/path/editable-path-actions";
import {
  setVectorPointHandlesFromAnchorDrag,
  updateVectorPointHandle,
} from "../../nodes/vector/point-edit";
import { finalizeVectorEndpointDrag } from "./endpoint-close";
import {
  getVectorDraggedEndpointPreviewPoint,
  resolveVectorEndpointDragTarget,
} from "./endpoint-targets";
import type { PaperSessionChromeController } from "./paper-session-chrome";
import type { VectorDragModifierState } from "./paper-session-interaction";
import { isPointSelectionIncluded } from "./paper-session-selection";
import type { VectorPaperSessionState } from "./paper-session-state";
import { projectPoint } from "./paper-session-styles";
import type { ActivePointDrag, VectorPathPoint, VectorPoint2D } from "./types";

const ENDPOINT_CLOSE_SNAP_DISTANCE_PX = 14;

const mapTargetSegment = (
  contours: VectorPaperSessionState["contours"],
  target: VectorPathPoint,
  mapper: (
    segment: VectorPaperSessionState["contours"][number]["segments"][number]
  ) => VectorPaperSessionState["contours"][number]["segments"][number]
) => {
  return contours.map((contour, contourIndex) => {
    if (contourIndex !== target.contourIndex) {
      return contour;
    }

    return {
      ...contour,
      segments: contour.segments.map((segment, segmentIndex) => {
        return segmentIndex === target.segmentIndex ? mapper(segment) : segment;
      }),
    };
  });
};

export interface PaperSessionPointDragController {
  finalizeActivePointDrag: () => void;
  updateDraggedGeometry: (
    role: ActivePointDrag["role"],
    contourIndex: number,
    segmentIndex: number,
    point: paper.Point,
    worldPoint: VectorPoint2D | null,
    modifiers: VectorDragModifierState
  ) => void;
}

export const createPaperSessionPointDragController = ({
  chrome,
  state,
}: {
  chrome: PaperSessionChromeController;
  state: VectorPaperSessionState;
}): PaperSessionPointDragController => {
  const syncPinnedLocalPoint = (
    localPoint: VectorPoint2D,
    worldPoint: VectorPoint2D | null
  ) => {
    chrome.syncNode({
      pinnedLocalPoint: { x: localPoint.x, y: localPoint.y },
      pinnedWorldPoint: worldPoint,
    });
  };

  const getDraggedAnchorPoints = (
    role: ActivePointDrag["role"],
    contourIndex: number,
    segmentIndex: number
  ) => {
    if (role !== "anchor") {
      return [];
    }

    const point = { contourIndex, segmentIndex };

    if (
      state.selectedPoints.length > 1 &&
      isPointSelectionIncluded(state.selectedPoints, point)
    ) {
      return state.selectedPoints;
    }

    return [point];
  };

  const applySingleAnchorDrag = (
    contourIndex: number,
    segmentIndex: number,
    point: paper.Point,
    localPoint: paper.Point,
    worldPoint: VectorPoint2D | null
  ) => {
    const matrix = state.matrix;
    const target = { contourIndex, segmentIndex };
    const nextEndpointDragTarget = matrix
      ? resolveVectorEndpointDragTarget(
          state.contours,
          target,
          { x: point.x, y: point.y },
          {
            projectPoint: (targetPoint) => projectPoint(matrix, targetPoint),
            snapDistancePx: ENDPOINT_CLOSE_SNAP_DISTANCE_PX,
          }
        )
      : null;
    const previewPoint = getVectorDraggedEndpointPreviewPoint(
      state.contours,
      target,
      { x: localPoint.x, y: localPoint.y },
      nextEndpointDragTarget
    );

    chrome.setEndpointDragTarget(nextEndpointDragTarget);
    state.contours = mapTargetSegment(state.contours, target, (segment) => ({
      ...segment,
      point: { x: previewPoint.x, y: previewPoint.y },
    }));
    chrome.applySourceSegmentToPaper(contourIndex, segmentIndex, {
      updateView: true,
    });
    syncPinnedLocalPoint(localPoint, worldPoint);
  };

  const updateDraggedGeometry = (
    role: ActivePointDrag["role"],
    contourIndex: number,
    segmentIndex: number,
    point: paper.Point,
    worldPoint: VectorPoint2D | null,
    modifiers: VectorDragModifierState
  ) => {
    const localPoint = chrome.getLocalPoint(point);
    const currentSegment = state.contours[contourIndex]?.segments[segmentIndex];

    if (!(localPoint && currentSegment)) {
      return;
    }

    const delta = {
      x: localPoint.x - currentSegment.point.x,
      y: localPoint.y - currentSegment.point.y,
    };

    if (role === "anchor" && modifiers.convertAnchorToSmooth) {
      chrome.setEndpointDragTarget(null);
      state.contours = setVectorPointHandlesFromAnchorDrag(state.contours, {
        constrainAngle: modifiers.constrainAngle,
        contourIndex,
        segmentIndex,
        value: delta,
      });
      chrome.applySourceSegmentToPaper(contourIndex, segmentIndex, {
        updateView: true,
      });
      syncPinnedLocalPoint(localPoint, worldPoint);
      return;
    }

    const selectedAnchorPoints = getDraggedAnchorPoints(
      role,
      contourIndex,
      segmentIndex
    );

    if (selectedAnchorPoints.length > 1) {
      chrome.setEndpointDragTarget(null);
      const nextContours = offsetEditablePathPoints(
        state.contours,
        selectedAnchorPoints,
        delta
      );

      if (!nextContours) {
        return;
      }

      state.contours = nextContours;

      for (const selectedPoint of selectedAnchorPoints) {
        chrome.applySourceSegmentToPaper(
          selectedPoint.contourIndex,
          selectedPoint.segmentIndex
        );
      }

      chrome.syncHoveredChrome();
      syncPinnedLocalPoint(localPoint, worldPoint);
      return;
    }

    if (role === "anchor") {
      applySingleAnchorDrag(
        contourIndex,
        segmentIndex,
        point,
        localPoint,
        worldPoint
      );
      return;
    }

    chrome.setEndpointDragTarget(null);
    state.contours = updateVectorPointHandle(state.contours, {
      constrainAngle: modifiers.constrainAngle,
      contourIndex,
      handleRole: role === "handle-in" ? "handleIn" : "handleOut",
      preserveSmoothCoupling: modifiers.preserveSmoothCoupling,
      segmentIndex,
      value: delta,
    });
    chrome.applySourceSegmentToPaper(contourIndex, segmentIndex, {
      updateView: true,
    });
    syncPinnedLocalPoint(localPoint, worldPoint);
  };

  const finalizeActivePointDrag = () => {
    if (!(
      state.activeDrag?.role === "anchor" &&
      state.endpointDragTarget &&
      state.activeDrag.type === "point"
    )) {
      return;
    }

    const finalizeResult = finalizeVectorEndpointDrag(
      state.contours,
      {
        contourIndex: state.activeDrag.contourIndex,
        segmentIndex: state.activeDrag.segmentIndex,
      },
      state.endpointDragTarget
    );

    if (!finalizeResult) {
      return;
    }

    const didChangeTopology = finalizeResult.contours !== state.contours;

    state.contours = finalizeResult.contours;
    chrome.setSelectedPoints(
      finalizeResult.selectedPoints,
      finalizeResult.primaryPoint
    );

    if (didChangeTopology) {
      chrome.syncNode();
    }
  };

  return {
    finalizeActivePointDrag,
    updateDraggedGeometry,
  };
};
