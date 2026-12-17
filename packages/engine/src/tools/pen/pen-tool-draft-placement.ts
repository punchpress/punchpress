import { round } from "../../math";
import {
  appendVectorContourSegment,
  closeVectorContour,
  getNodeLocalPoint,
  type Point,
  replaceVectorContourSegment,
} from "../../nodes";
import type { PenTool } from "./pen-tool";
import {
  commitAuthoringHistoryStep,
  ensureAuthoringHistoryStep,
  finishAuthoringSession,
  getActiveAuthoringSession,
  releaseAuthoringHistoryStep,
} from "./pen-tool-authoring-session";
import {
  applyDraftSpaceDrag,
  resolveCloseTarget,
} from "./pen-tool-close-target";
import {
  getNodeContour,
  getNodeContours,
  getPenDragHandle,
  getZeroHandle,
  isPenEditableNode,
  type PenAuthoringSession,
  type PenPlacementUpdateOptions,
  type PenPointTarget,
  roundHandle,
} from "./pen-tool-types";

export const beginDraftPlacement = (
  tool: PenTool,
  session: PenAuthoringSession,
  point: Point
) => {
  const node = tool.editor.nodes.get(session.nodeId);
  const bbox = tool.editor.nodes.getGeometry(session.nodeId)?.bbox;
  const contour = getNodeContour(node, session.contourIndex);

  if (!(isPenEditableNode(node) && bbox && contour)) {
    return;
  }

  if (!ensureAuthoringHistoryStep(tool, session)) {
    return;
  }

  const isFirstPoint = !session.hasPlacedInitialPoint;
  const anchorLocalPoint = isFirstPoint
    ? contour.segments[0]?.point || { x: 0, y: 0 }
    : getNodeLocalPoint(node, bbox, point);

  session.draft = {
    anchorCanvasPoint: {
      x: round(point.x, 2),
      y: round(point.y, 2),
    },
    anchorLocalPoint: {
      x: round(anchorLocalPoint.x, 2),
      y: round(anchorLocalPoint.y, 2),
    },
    currentCanvasPoint: {
      x: round(point.x, 2),
      y: round(point.y, 2),
    },
    dragHandle: null,
    kind: isFirstPoint ? "first-point" : "next-point",
    target: resolveCloseTarget(tool, node, bbox, point, contour),
  };
  session.hoverPoint = null;
  session.hoverTarget = null;
  tool.editor.selection.preview.notifyInteractionChanged();
};

export const cancelDraftPlacement = (tool: PenTool) => {
  const session = getActiveAuthoringSession(tool);

  if (!session?.draft) {
    return false;
  }

  const draft = session.draft;
  session.draft = null;
  session.hoverPoint = null;
  session.hoverTarget = null;

  if (draft.kind === "first-point") {
    return finishAuthoringSession(tool, { commit: false });
  }

  releaseAuthoringHistoryStep(tool, session);
  tool.editor.selection.preview.notifyInteractionChanged();
  return true;
};

export const completeDraftPlacement = (
  tool: PenTool,
  point: Point,
  options: PenPlacementUpdateOptions = {}
) => {
  const session = getActiveAuthoringSession(tool);

  if (!(session?.draft && point)) {
    return false;
  }

  const node = tool.editor.nodes.get(session.nodeId);
  const bbox = tool.editor.nodes.getGeometry(session.nodeId)?.bbox;
  const contour = getNodeContour(node, session.contourIndex);

  if (!(isPenEditableNode(node) && bbox && contour)) {
    return false;
  }

  updateDraftPlacement(tool, point, options);

  const draft = session.draft;
  session.draft = null;

  if (draft.kind === "first-point") {
    session.hasPlacedInitialPoint = true;
    tool.editor.selection.preview.notifyInteractionChanged();
    return commitAuthoringHistoryStep(tool, session);
  }

  if (draft.target?.type === "start-anchor") {
    session.hasAuthoredChange = true;
    const nextContours = draft.dragHandle
      ? replaceVectorContourSegment(getNodeContours(node), {
          contourIndex: session.contourIndex,
          handleIn: roundHandle({
            x: -draft.dragHandle.x,
            y: -draft.dragHandle.y,
          }),
          pointType: "smooth",
          segmentIndex: draft.target.segmentIndex,
        })
      : getNodeContours(node);

    tool.editor.document.paths.updateContours(
      node.id,
      closeVectorContour(nextContours, session.contourIndex)
    );
    return finishClosedContour(tool, session, {
      contourIndex: session.contourIndex,
      segmentIndex: draft.target.segmentIndex,
    });
  }

  const nextPointType = draft.dragHandle ? "smooth" : "corner";

  session.hasAuthoredChange = true;
  tool.editor.document.paths.updateContours(
    node.id,
    appendVectorContourSegment(getNodeContours(node), {
      contourIndex: session.contourIndex,
      handleIn: draft.dragHandle
        ? roundHandle({
            x: -draft.dragHandle.x,
            y: -draft.dragHandle.y,
          })
        : getZeroHandle(),
      handleOut: draft.dragHandle
        ? roundHandle(draft.dragHandle)
        : getZeroHandle(),
      point: draft.anchorLocalPoint,
      pointType: nextPointType,
    }),
    {
      pinnedLocalPoint: draft.anchorLocalPoint,
      pinnedWorldPoint: draft.anchorCanvasPoint,
    }
  );
  tool.editor.tools.pathEditing.setPoint({
    contourIndex: session.contourIndex,
    segmentIndex: contour.segments.length,
  });
  tool.editor.selection.preview.notifyInteractionChanged();
  return commitAuthoringHistoryStep(tool, session);
};

const finishClosedContour = (
  tool: PenTool,
  session: PenAuthoringSession,
  selectedPoint: PenPointTarget | null
) => {
  tool.authoringSession = null;
  tool.idleHoverTarget = null;
  tool.editor.tools.pathEditing.setPoint(selectedPoint || null);
  tool.editor.selection.preview.notifyInteractionChanged();

  return commitAuthoringHistoryStep(tool, session);
};

export const updateDraftPlacement = (
  tool: PenTool,
  point: Point,
  {
    dragDistancePx = 0,
    preserveAspectRatio: constrainAngle,
    spaceKey = false,
  }: PenPlacementUpdateOptions = {}
) => {
  const session = getActiveAuthoringSession(tool);

  if (!(session?.draft && point)) {
    return false;
  }

  const node = tool.editor.nodes.get(session.nodeId);
  const bbox = tool.editor.nodes.getGeometry(session.nodeId)?.bbox;
  const contour = getNodeContour(node, session.contourIndex);

  if (!(isPenEditableNode(node) && bbox && contour)) {
    return false;
  }

  const draft = session.draft;
  const nextCanvasPoint = {
    x: round(point.x, 2),
    y: round(point.y, 2),
  };

  if (spaceKey) {
    return applyDraftSpaceDrag(
      tool,
      session,
      draft,
      node,
      bbox,
      contour,
      nextCanvasPoint
    );
  }

  const localPoint = getNodeLocalPoint(node, bbox, point);

  if (draft.kind === "first-point") {
    const nextHandle = getPenDragHandle({
      constrainAngle,
      anchorLocalPoint: draft.anchorLocalPoint,
      currentLocalPoint: localPoint,
      dragDistancePx,
    });

    draft.dragHandle = nextHandle;

    tool.editor.document.paths.updateContours(
      node.id,
      replaceVectorContourSegment(getNodeContours(node), {
        contourIndex: session.contourIndex,
        handleIn: nextHandle
          ? {
              x: -nextHandle.x,
              y: -nextHandle.y,
            }
          : getZeroHandle(),
        handleOut: nextHandle || getZeroHandle(),
        pointType: nextHandle ? "smooth" : "corner",
        segmentIndex: 0,
      })
    );
    draft.currentCanvasPoint = nextCanvasPoint;
    tool.editor.selection.preview.notifyInteractionChanged();
    return true;
  }

  draft.dragHandle = getPenDragHandle({
    constrainAngle,
    anchorLocalPoint: draft.anchorLocalPoint,
    currentLocalPoint: localPoint,
    dragDistancePx,
  });
  draft.target = resolveCloseTarget(
    tool,
    node,
    bbox,
    draft.anchorCanvasPoint,
    contour
  );
  draft.currentCanvasPoint = nextCanvasPoint;
  tool.editor.selection.preview.notifyInteractionChanged();
  return true;
};
