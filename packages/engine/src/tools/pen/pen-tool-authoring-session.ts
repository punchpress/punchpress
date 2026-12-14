import { ROOT_PARENT_ID } from "@punchpress/punch-schema";
import {
  createDefaultVectorContour,
  createOpenVectorContour,
  type Point,
  reverseVectorContour,
} from "../../nodes";
import { getSelectedEndpointContinuationTarget } from "./pen-existing-point-actions";
import type { PenTool } from "./pen-tool";
import type {
  PenAuthoringSession,
  PenContinuationTarget,
  PenEditableNode,
} from "./pen-tool-types";
import {
  getContourSegmentCount,
  getNodeContour,
  getNodeContours,
  isPenEditableNode,
} from "./pen-tool-types";

export const getActiveAuthoringSession = (tool: PenTool) => {
  const session = tool.authoringSession;

  if (!session) {
    return null;
  }

  const node = tool.editor.nodes.get(session.nodeId);
  const contour = getNodeContour(node, session.contourIndex);

  if (!(isPenEditableNode(node) && contour && !contour.closed)) {
    tool.authoringSession = null;
    return null;
  }

  return session;
};

export const startSelectedEndpointContinuationSession = (tool: PenTool) => {
  const continuation = getSelectedEndpointContinuationTarget(tool.editor);

  if (!continuation) {
    return false;
  }

  return startContinuationSession(tool, continuation.node, continuation.target);
};

export const finishAuthoringSession = (
  tool: PenTool,
  { commit } = { commit: true }
) => {
  const session = tool.authoringSession;

  if (!session) {
    return false;
  }

  const node = tool.editor.nodes.get(session.nodeId);
  const shouldCommit =
    commit &&
    session.hasAuthoredChange &&
    getContourSegmentCount(node, session.contourIndex) >= 2;

  tool.authoringSession = null;
  tool.idleHoverTarget = null;
  tool.editor.tools.pathEditing.setPoint(null);
  tool.editor.selection.preview.notifyInteractionChanged();

  if (shouldCommit && session.historyMark) {
    return tool.editor.history.commit(session.historyMark);
  }

  if (session.historyMark) {
    return tool.editor.history.revertToMark(session.historyMark);
  }

  if (getContourSegmentCount(node, session.contourIndex) < 2) {
    return tool.editor.history.undo();
  }

  return true;
};

export const ensureAuthoringHistoryStep = (
  tool: PenTool,
  session: PenAuthoringSession
) => {
  if (session.historyMark) {
    return true;
  }

  session.historyMark = tool.editor.history.mark(session.historyName);
  return Boolean(session.historyMark);
};

export const commitAuthoringHistoryStep = (
  tool: PenTool,
  session: PenAuthoringSession
) => {
  if (!session.historyMark) {
    session.hasAuthoredChange = false;
    return true;
  }

  const didCommit = tool.editor.history.commit(session.historyMark);

  session.historyMark = null;
  session.hasAuthoredChange = false;
  return didCommit;
};

export const releaseAuthoringHistoryStep = (
  tool: PenTool,
  session: PenAuthoringSession
) => {
  if (!session.historyMark) {
    return true;
  }

  const didRevert = tool.editor.history.revertToMark(session.historyMark);

  session.historyMark = null;
  session.hasAuthoredChange = false;
  return didRevert;
};

export const syncAuthoringSessionAfterHistoryChange = (tool: PenTool) => {
  const session = tool.authoringSession;

  if (!session) {
    return false;
  }

  session.draft = null;
  session.hasAuthoredChange = false;
  session.historyMark = null;
  session.hoverPoint = null;
  session.hoverTarget = null;

  const node = tool.editor.nodes.get(session.nodeId);
  const contour = getNodeContour(node, session.contourIndex);

  if (!(isPenEditableNode(node) && contour && !contour.closed)) {
    tool.authoringSession = null;
    tool.idleHoverTarget = null;
    tool.editor.getState().setActiveTool("pen");
    tool.editor.tools.pathEditing.setNodeId(null);
    tool.editor.tools.pathEditing.setPoint(null);
    tool.editor.selection.preview.notifyInteractionChanged();
    return true;
  }

  const lastSegmentIndex = contour.segments.length - 1;

  if (lastSegmentIndex < 0) {
    tool.authoringSession = null;
    tool.idleHoverTarget = null;
    tool.editor.getState().setActiveTool("pen");
    tool.editor.tools.pathEditing.setNodeId(null);
    tool.editor.tools.pathEditing.setPoint(null);
    tool.editor.selection.preview.notifyInteractionChanged();
    return true;
  }

  session.hasPlacedInitialPoint = true;
  tool.editor.getState().setActiveTool("pen");
  tool.editor.tools.pathEditing.setNodeId(session.nodeId);
  tool.editor.tools.pathEditing.setPoint({
    contourIndex: session.contourIndex,
    segmentIndex: lastSegmentIndex,
  });
  tool.editor.selection.preview.notifyInteractionChanged();
  return true;
};

export const startAuthoringSession = (tool: PenTool, point: Point) => {
  const historyMark = tool.editor.history.mark("draw vector path");

  if (!historyMark) {
    return false;
  }

  let nodeId: string | null = null;

  tool.editor.run(() => {
    if (tool.editor.tools.pathEditing.nodeId) {
      tool.editor.tools.pathEditing.stop();
    }

    nodeId = tool.editor.getState().addPathNode(ROOT_PARENT_ID, point, {
      activatePointer: false,
      patch: {
        closed: false,
        segments: [
          {
            ...createDefaultVectorContour().segments[0],
            ...createOpenVectorContour({ x: 0, y: 0 }).segments[0],
          },
        ],
      },
    });
  });

  if (!nodeId) {
    tool.editor.history.revertToMark(historyMark);
    return false;
  }

  tool.editor.tools.pathEditing.setNodeId(nodeId);
  tool.editor.tools.pathEditing.setPoint({
    contourIndex: 0,
    segmentIndex: 0,
  });

  tool.idleHoverTarget = null;
  tool.authoringSession = {
    contourIndex: 0,
    draft: null,
    hasAuthoredChange: false,
    hasPlacedInitialPoint: false,
    historyName: "draw vector path",
    historyMark,
    hoverPoint: null,
    hoverTarget: null,
    nodeId,
  };
  tool.editor.selection.preview.notifyInteractionChanged();
  return true;
};

export const startContinuationSession = (
  tool: PenTool,
  node: PenEditableNode,
  target: PenContinuationTarget
) => {
  const contour = getNodeContour(node, target.contourIndex);

  if (!(
    isPenEditableNode(node) &&
    contour &&
    !contour.closed &&
    contour.segments.length > 0
  )) {
    return false;
  }

  let historyMark = null;
  let continuationTarget = target;

  if (target.endpoint === "start") {
    historyMark = tool.editor.history.mark("continue vector path");

    if (!historyMark) {
      return false;
    }

    tool.editor.document.paths.updateContours(
      node.id,
      reverseVectorContour(getNodeContours(node), target.contourIndex)
    );
    continuationTarget = {
      ...target,
      endpoint: "end",
      segmentIndex: contour.segments.length - 1,
    };
  }

  tool.editor.tools.pathEditing.setNodeId(node.id);
  tool.editor.tools.pathEditing.setPoint({
    contourIndex: continuationTarget.contourIndex,
    segmentIndex: continuationTarget.segmentIndex,
  });

  tool.idleHoverTarget = null;
  tool.authoringSession = {
    contourIndex: continuationTarget.contourIndex,
    draft: null,
    hasAuthoredChange: false,
    hasPlacedInitialPoint: true,
    historyName: "continue vector path",
    historyMark,
    hoverPoint: null,
    hoverTarget: null,
    nodeId: node.id,
  };
  tool.editor.selection.preview.notifyInteractionChanged();
  return true;
};
