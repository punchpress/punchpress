import type { NodePatch } from "../../document";
import type { Editor } from "../../editor";
import {
  getResizedNodeUpdate,
  getResizedShapeNodeUpdate,
  getScaledPathEditingNodeUpdate,
  type Point,
} from "../../nodes";
import { measurePerf } from "../../perf-hooks";
import { PERF_SPANS } from "../../perf-labels";
import { getRasterBoxResizeUpdate } from "../../raster";
import {
  getPointerResizeScale,
  getResizedArtboardNodeUpdate,
  getScaledFixedAnchor,
  getShapeBoxResizePreview,
} from "./resize-selection-helpers";
import {
  clearResizeSnap,
  getSnappedResizePoint,
} from "./resize-selection-snap";
import type {
  AggregateResizeSession,
  RasterBoxResizeSession,
  RasterScaleResizeSession,
  ResizeSelectionSession,
  ShapeBoxResizeSession,
} from "./transform-session-types";

export const isAggregateResizeSession = (
  session: ResizeSelectionSession | null | undefined
): session is AggregateResizeSession => {
  return session?.mode === "aggregate";
};

const setShapeBoxResizePreview = (
  editor: Editor,
  session:
    | RasterBoxResizeSession
    | RasterScaleResizeSession
    | ShapeBoxResizeSession,
  nodeUpdate: NodePatch
) => {
  const nodeId = session.nodeIds[0];
  const frames = getShapeBoxResizePreview(session.baseNode, nodeUpdate);

  if (!(nodeId && frames?.renderFrame && frames?.transformFrame)) {
    return [];
  }

  if (session.mode === "shape-box" || session.mode === "raster-scale") {
    session.previewNodeUpdate = nodeUpdate;
  }

  editor.selection.preview.setDrag({
    effectiveNodeIdSet: new Set([nodeId]),
    nodeIdSet: new Set([nodeId]),
    nodeIds: [nodeId],
    resize: {
      frame: frames.renderFrame,
      nodeUpdate,
      transformFrame: frames.transformFrame,
    },
  });

  return [nodeId];
};

const setResizeSelectionPreview = (
  editor: Editor,
  session: AggregateResizeSession,
  scale: number
) => {
  if (!Number.isFinite(scale)) {
    return [];
  }

  session.previewScale = scale;
  const previewNodeIds = session.previewNodeIds || session.nodeIds;
  editor.selection.preview.setDrag({
    effectiveNodeIdSet: new Set(session.nodeIds),
    nodeIdSet: new Set([...session.nodeIds, ...previewNodeIds]),
    nodeIds: previewNodeIds,
    resize: {
      anchorCanvas: { ...session.pivotCanvas },
      scale,
    },
  });

  return previewNodeIds;
};

const updateResizeSelectionMeasured = (
  editor: Editor,
  session: ResizeSelectionSession | null | undefined,
  {
    fromCenter = false,
    pointCanvas = undefined,
    preserveAspectRatio = false,
    preview = false,
    scale: requestedScale = undefined,
  }: {
    fromCenter?: boolean;
    pointCanvas?: Point;
    preserveAspectRatio?: boolean;
    preview?: boolean;
    scale?: number;
  } = {}
) => {
  if (!session) {
    return [];
  }

  const scale =
    requestedScale ??
    getPointerResizeScale(session, pointCanvas, fromCenter) ??
    1;

  if (session.mode === "shape-box") {
    const nodeUpdate = getResizedShapeNodeUpdate(
      session.baseNode,
      session.baseBBox,
      session.anchorCanvas,
      pointCanvas,
      session.handle,
      { fromCenter, preserveAspectRatio }
    );

    if (!nodeUpdate) {
      return [];
    }

    if (preview) {
      return setShapeBoxResizePreview(editor, session, nodeUpdate);
    }

    editor.nodes.update(session.nodeIds[0], nodeUpdate);
    return session.nodeIds;
  }

  if (session.mode === "raster-scale") {
    if (!Number.isFinite(scale)) {
      return [];
    }

    const nodeUpdate = getResizedNodeUpdate(
      session.baseNode,
      session.baseBBox,
      getScaledFixedAnchor(session, scale, fromCenter),
      scale,
      session.direction
    );
    session.previewNodeUpdate = nodeUpdate;
    return setShapeBoxResizePreview(editor, session, nodeUpdate);
  }

  if (session.mode === "raster-box") {
    const nodeUpdate = getRasterBoxResizeUpdate(
      editor,
      session.baseNode,
      session.baseBBox,
      session.anchorCanvas,
      pointCanvas,
      session.handle,
      { fromCenter, preserveAspectRatio }
    );

    if (!nodeUpdate) {
      return [];
    }

    session.previewNodeUpdate = nodeUpdate;
    return setShapeBoxResizePreview(editor, session, nodeUpdate);
  }

  if (session.mode === "artboard-box") {
    const nodeId = session.nodeIds[0];
    const nodeUpdate = getResizedArtboardNodeUpdate(
      session.baseNode,
      session.baseBBox,
      pointCanvas,
      { fromCenter, handle: session.handle }
    );

    if (!nodeUpdate) {
      return [];
    }

    editor.nodes.update(nodeId, nodeUpdate);
    return [nodeId];
  }

  if (session.mode === "single-scale") {
    if (!Number.isFinite(scale)) {
      return [];
    }

    const nodeId = session.nodeIds[0];

    editor.nodes.update(
      nodeId,
      session.pathEditing
        ? getScaledPathEditingNodeUpdate(
            session.baseNode,
            session.baseBBox,
            fromCenter ? session.centerCanvas : session.anchorCanvas,
            scale
          )
        : getResizedNodeUpdate(
            session.baseNode,
            session.baseBBox,
            getScaledFixedAnchor(session, scale, fromCenter),
            scale,
            session.direction
          )
    );

    return [nodeId];
  }

  if (!Number.isFinite(scale)) {
    return [];
  }

  if (isAggregateResizeSession(session)) {
    session.pivotCanvas =
      fromCenter && session.centerCanvas
        ? session.centerCanvas
        : session.anchorCanvas;
    return setResizeSelectionPreview(editor, session, scale);
  }

  return [];
};

export const updateResizeSelection = (
  editor: Editor,
  session: ResizeSelectionSession | null | undefined,
  {
    fromCenter = false,
    pointCanvas = undefined,
    preserveAspectRatio = false,
    preview = false,
    queueRefresh: _queueRefresh = undefined,
    scale = undefined,
    snap = false,
  }: {
    fromCenter?: boolean;
    pointCanvas?: Point;
    preserveAspectRatio?: boolean;
    preview?: boolean;
    queueRefresh?: boolean;
    scale?: number;
    snap?: boolean;
  } = {}
) => {
  return measurePerf(PERF_SPANS.transformResizeUpdate, () =>
    updateResizeSelectionMeasured(editor, session, {
      fromCenter,
      pointCanvas:
        snap && editor.selection.snappingEnabled
          ? getSnappedResizePoint(editor, session, pointCanvas)
          : clearResizeSnap(editor, pointCanvas),
      preserveAspectRatio,
      preview,
      scale,
    })
  );
};
