import type paper from "paper";
import type { Editor } from "../../editor";
import { hasPointerMovedAtLeast } from "../../nodes/primitives/pointer-distance";
import { getVectorPathCursorMode } from "../../nodes/vector/path-edit-interaction";
import {
  findVectorPathInsertTarget,
  splitVectorContourAtOffset,
} from "./paper-point-insert";
import type { PaperSessionChromeController } from "./paper-session-chrome";
import {
  findPathBodyHit,
  getInteractiveHit,
} from "./paper-session-interaction";
import { createPaperSessionMarqueeDragController } from "./paper-session-marquee-drag";
import type { PaperSessionNodeDragController } from "./paper-session-node-drag";
import { isPointSelectionIncluded } from "./paper-session-selection";
import type { VectorPaperSessionState } from "./paper-session-state";
import type {
  ActivePointDrag,
  PaperToolEvent,
  PendingPress,
  VectorPathPointRole,
} from "./types";

interface CreatePaperSessionPointerControllerOptions {
  chrome: PaperSessionChromeController;
  editor: Editor;
  nodeDrag: PaperSessionNodeDragController;
  nodeId: string;
  onExitPathEditing: () => void;
  onHistoryStart: () => string | null;
  scope: paper.PaperScope;
  state: VectorPaperSessionState;
}

export interface PaperSessionPointerController {
  beginPendingDrag: (event: PaperToolEvent) => void;
  finalizePendingPress: (
    pendingPress: PendingPress | null,
    event: PaperToolEvent
  ) => boolean;
  finalizeSelectionMarquee: (event: PaperToolEvent) => boolean;
  getPathInteraction: (point: paper.Point) => {
    bodyHit: paper.Path | null;
    insertTarget: ReturnType<typeof findVectorPathInsertTarget>;
  };
  handlePointMouseDown: (
    event: paper.ToolEvent,
    hit: paper.HitResult,
    role: VectorPathPointRole,
    isAdditiveSelection: boolean
  ) => void;
  resetInteractionChrome: () => void;
  updateCursor: (point: paper.Point, event?: MouseEvent | null) => void;
  updateSelectionMarqueeDrag: (event: paper.ToolEvent) => boolean;
}

export const createPaperSessionPointerController = ({
  chrome,
  editor,
  nodeDrag,
  nodeId,
  onExitPathEditing,
  onHistoryStart,
  scope,
  state,
}: CreatePaperSessionPointerControllerOptions): PaperSessionPointerController => {
  let ownsHoveredNode = false;

  const setHoveredNode = (hoveredNodeId: string | null) => {
    ownsHoveredNode = Boolean(hoveredNodeId);
    editor.setHoveredNode(hoveredNodeId);
  };

  const resetInteractionChrome = () => {
    chrome.setActiveCursorCompanionLabel(null);
    chrome.setHoveredPoint(null);
    chrome.setHoverCursorMode(null);
    chrome.setActiveCursorMode(null);

    if (ownsHoveredNode) {
      ownsHoveredNode = false;
      editor.setHoveredNode(null);
    }
  };

  const getPathInteraction = (point: paper.Point) => {
    const localPoint = chrome.getLocalPoint(point);

    if (!localPoint) {
      return {
        bodyHit: null,
        insertTarget: null,
      };
    }

    return {
      bodyHit: findPathBodyHit(state.localPaths, localPoint),
      insertTarget: state.interactionPolicy.canInsertPoint
        ? findVectorPathInsertTarget(state.localPaths, localPoint)
        : null,
    };
  };

  const insertPointAtTarget = (
    target: Extract<PendingPress, { type: "insert" }>
  ) => {
    const contour = state.contours[target.contourIndex];

    if (!contour) {
      return false;
    }

    const insertion = splitVectorContourAtOffset(scope, contour, target);

    if (!insertion) {
      return false;
    }

    return editor.insertPathPoint(insertion, nodeId);
  };

  const updateCursor = (
    point: paper.Point,
    event: MouseEvent | null = null
  ) => {
    if (state.isPanning) {
      chrome.setHoveredPoint(null);
      chrome.setHoverCursorMode(null);
      chrome.setActiveCursorMode(null);
      setHoveredNode(null);
      return;
    }

    if (state.nodeDragSession || state.activeDrag || state.selectionMarquee) {
      setHoveredNode(null);
      return;
    }

    const hit = getInteractiveHit(scope, point);
    const role = hit?.item?.data?.role as string | undefined;
    const { bodyHit, insertTarget } = getPathInteraction(point);

    if (
      hit &&
      (role === "anchor" || role === "handle-in" || role === "handle-out") &&
      typeof hit.item.data?.contourIndex === "number" &&
      typeof hit.item.data?.segmentIndex === "number"
    ) {
      chrome.setHoveredPoint({
        contourIndex: hit.item.data.contourIndex,
        role,
        segmentIndex: hit.item.data.segmentIndex,
      });
      setHoveredNode(null);
    } else {
      chrome.setHoveredPoint(null);
      setHoveredNode(nodeDrag.getExternalNodeId(event));
    }

    const externalNodeId = nodeDrag.getExternalNodeId(event);
    const hoverCursorMode = getVectorPathCursorMode({
      isBodyHit: Boolean(bodyHit && !externalNodeId),
      isInsertHit: Boolean(insertTarget && !externalNodeId),
      role,
    });

    chrome.setHoverCursorMode(hoverCursorMode);
  };

  const marqueeDrag = createPaperSessionMarqueeDragController({
    chrome,
    editor,
    nodeDrag,
    nodeId,
    onExitPathEditing,
    scope,
    state,
    updateCursor,
  });

  const handlePointMouseDown = (
    event: paper.ToolEvent,
    hit: paper.HitResult,
    role: ActivePointDrag["role"],
    isAdditiveSelection: boolean
  ) => {
    const contourIndex = hit.item.data?.contourIndex as number;
    const segmentIndex = hit.item.data?.segmentIndex as number;
    const pointSelection = {
      contourIndex,
      segmentIndex,
    };

    if (role === "anchor" && isAdditiveSelection) {
      const nextSelectedPoints = isPointSelectionIncluded(
        state.selectedPoints,
        pointSelection
      )
        ? state.selectedPoints.filter((currentPoint) => {
            return !(
              currentPoint.contourIndex === pointSelection.contourIndex &&
              currentPoint.segmentIndex === pointSelection.segmentIndex
            );
          })
        : [...state.selectedPoints, pointSelection];
      const nextPrimaryPoint =
        nextSelectedPoints.length === 1
          ? (nextSelectedPoints[0] ?? null)
          : null;

      chrome.setSelectedPoints(nextSelectedPoints, nextPrimaryPoint);
    } else {
      state.pendingPress = {
        contourIndex,
        origin: event.point.clone(),
        role,
        segmentIndex,
        type: "point",
      };
      chrome.setSelectedPoints(
        isPointSelectionIncluded(state.selectedPoints, pointSelection)
          ? state.selectedPoints
          : [pointSelection],
        pointSelection
      );
    }

    chrome.setHoveredPoint({
      contourIndex,
      role,
      segmentIndex,
    });
    chrome.setHoverCursorMode("point");
  };

  const beginPendingDrag = (event: PaperToolEvent) => {
    if (
      state.pendingPress?.type === "body" ||
      state.pendingPress?.type === "insert"
    ) {
      state.pendingPress = null;

      if (event.event) {
        nodeDrag.startNodeDrag(event.event);
      }
    }

    if (!(
      state.pendingPress?.type === "point" &&
      !state.activeDrag &&
      hasPointerMovedAtLeast(
        state.pendingPress.origin,
        event.point,
        "vectorPathPointDrag"
      )
    )) {
      return;
    }

    state.activeDrag = state.pendingPress;
    state.pendingPress = null;
    state.historyMark = onHistoryStart();
    state.isGeometryDragging = true;
    chrome.setEndpointDragTarget(null);
    chrome.setHoveredPoint(null);
    chrome.setHoverCursorMode(null);
    chrome.setActiveCursorMode("point");
    editor.setHoveredNode(null);
  };

  const finalizePendingPress = (
    pendingPress: PendingPress | null,
    event: PaperToolEvent
  ) => {
    if (state.activeDrag) {
      return false;
    }

    if (pendingPress?.type === "insert") {
      insertPointAtTarget(pendingPress);
    } else if (pendingPress?.type === "empty" && !pendingPress.additive) {
      marqueeDrag.handleEmptyCanvasRelease(event);
    }

    updateCursor(event.point, event.event || null);
    return true;
  };

  return {
    beginPendingDrag,
    finalizePendingPress,
    finalizeSelectionMarquee: marqueeDrag.finalizeSelectionMarquee,
    getPathInteraction,
    handlePointMouseDown,
    resetInteractionChrome,
    updateCursor,
    updateSelectionMarqueeDrag: marqueeDrag.updateSelectionMarqueeDrag,
  };
};
