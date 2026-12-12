import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { Bounds, Point } from "../nodes/primitives/geometry-types";
import { round } from "../nodes/primitives/math";
import {
  getNodeLocalPoint,
  getNodeWorldPoint,
} from "../nodes/primitives/rotation";
import { VECTOR_ANCHOR_INTERACTION_RADIUS_PX } from "../nodes/vector/interaction-constants";
import { replaceVectorContourSegment } from "../nodes/vector/vector-contour-operations";
import type { PenTool } from "./pen-tool";
import {
  getNodeContour,
  getNodeContours,
  isPenEditableNode,
  isSamePoint,
  type PenAuthoringSession,
  type PenDraftPlacement,
  type PenEditableNode,
} from "./pen-tool-types";

export const resolveCloseTarget = (
  tool: PenTool,
  node: PenEditableNode,
  bbox: Bounds,
  point: Point,
  contour: VectorContourDocument
) => {
  const startPoint = contour.segments[0]?.point;

  if (
    !startPoint ||
    contour.segments.length < 2 ||
    !shouldCloseContour(tool, node, bbox, point, startPoint)
  ) {
    return null;
  }

  return {
    segmentIndex: 0,
    type: "start-anchor",
  } as const;
};

export const setHoverPoint = (
  tool: PenTool,
  session: PenAuthoringSession,
  point: Point
) => {
  const node = tool.editor.getNode(session.nodeId);
  const bbox = tool.editor.getNodeGeometry(session.nodeId)?.bbox;
  const contour = getNodeContour(node, session.contourIndex);

  if (!(isPenEditableNode(node) && bbox && contour)) {
    return false;
  }

  const nextHoverPoint = getNodeLocalPoint(node, bbox, point);
  const nextHoverTarget = resolveCloseTarget(tool, node, bbox, point, contour);
  const didHoverPointChange = !(
    session.hoverPoint && isSamePoint(session.hoverPoint, nextHoverPoint)
  );
  const didHoverTargetChange =
    session.hoverTarget?.type !== nextHoverTarget?.type ||
    session.hoverTarget?.segmentIndex !== nextHoverTarget?.segmentIndex;

  if (!(didHoverPointChange || didHoverTargetChange)) {
    return false;
  }

  session.hoverPoint = {
    x: round(nextHoverPoint.x, 2),
    y: round(nextHoverPoint.y, 2),
  };
  session.hoverTarget = nextHoverTarget;
  tool.editor.notifyInteractionPreviewChanged();
  return true;
};

export const shouldCloseContour = (
  tool: PenTool,
  node: PenEditableNode,
  bbox: Bounds,
  point: Point,
  startPoint: Point
) => {
  const startWorldPoint = getNodeWorldPoint(node, bbox, startPoint);
  const closeDistance =
    VECTOR_ANCHOR_INTERACTION_RADIUS_PX / Math.max(tool.editor.zoom || 1, 1);

  return (
    Math.hypot(point.x - startWorldPoint.x, point.y - startWorldPoint.y) <=
    closeDistance
  );
};

export const applyDraftSpaceDrag = (
  tool: PenTool,
  session: PenAuthoringSession,
  draft: PenDraftPlacement,
  node: PenEditableNode,
  bbox: Bounds,
  contour: VectorContourDocument,
  nextCanvasPoint: Point
) => {
  const nextAnchorCanvasPoint = {
    x: round(
      draft.anchorCanvasPoint.x +
        (nextCanvasPoint.x - draft.currentCanvasPoint.x),
      2
    ),
    y: round(
      draft.anchorCanvasPoint.y +
        (nextCanvasPoint.y - draft.currentCanvasPoint.y),
      2
    ),
  };

  draft.anchorCanvasPoint = nextAnchorCanvasPoint;
  draft.anchorLocalPoint = {
    x: round(getNodeLocalPoint(node, bbox, nextAnchorCanvasPoint).x, 2),
    y: round(getNodeLocalPoint(node, bbox, nextAnchorCanvasPoint).y, 2),
  };
  draft.currentCanvasPoint = nextCanvasPoint;

  if (draft.kind === "first-point") {
    tool.editor.updateVectorContours(
      node.id,
      replaceVectorContourSegment(getNodeContours(node), {
        contourIndex: session.contourIndex,
        point: draft.anchorLocalPoint,
        segmentIndex: 0,
      }),
      {
        pinnedLocalPoint: draft.anchorLocalPoint,
        pinnedWorldPoint: draft.anchorCanvasPoint,
      }
    );
  }

  draft.target = resolveCloseTarget(
    tool,
    node,
    bbox,
    draft.anchorCanvasPoint,
    contour
  );

  tool.editor.notifyInteractionPreviewChanged();
  return true;
};
