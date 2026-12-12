import type { NodeDocument } from "@punchpress/punch-schema";
import {
  getBakedEffectContainers,
  scaleEffects,
} from "../../appearance/effects/effect-transform";
import {
  carryMasks,
  scaleAbout,
  scaleResizedMasks,
} from "../../appearance/masks/mask-rebase";
import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { NodePatch } from "../../document/state/store/editor-store-types";
import type { Editor } from "../../editor";
import { isArtboardNode, isContainerNode } from "../../nodes/node-tree";
import type {
  Point,
  ResizeCorner,
  ResizeDirection,
  ResizeHandle,
} from "../../nodes/primitives/geometry-types";
import {
  getCornerPointFromBounds,
  getResizeAnchorFromBounds,
  getResizeCorner,
  getResizedNodeUpdate,
  getScaledGroupNodeUpdate,
  getScaledPathEditingNodeUpdate,
} from "../../nodes/primitives/group-resize";
import { getNodeWorldCenter } from "../../nodes/primitives/resize-from-center";
import { getNodeWorldPoint } from "../../nodes/primitives/rotation";
import { getResizedShapeNodeUpdate } from "../../nodes/primitives/shape-resize";
import { getRasterBoxResizeUpdate } from "../../raster/resize";
import { SNAP_SCREEN_PX, snapPoint } from "../snapping/snap-match";
import { getNodeSnapBounds, getSnapTargets } from "../snapping/snap-targets";
import {
  getMirroredDirection,
  getMirroredHandle,
  getPointerResizeScale,
  getResizedArtboardNodeUpdate,
  getScaledFixedAnchor,
  getShapeBoxResizePreview,
} from "./resize-selection-helpers";
import type {
  AggregateResizeSession,
  ArtboardBoxResizeSession,
  BaseNodeWithBBox,
  RasterBoxResizeSession,
  RasterScaleResizeSession,
  ResizeSelectionSession,
  ShapeBoxResizeSession,
  SingleScaleResizeSession,
} from "./transform-session-types";

const CORNER_DIRECTION: Record<ResizeCorner, ResizeDirection> = {
  ne: [1, -1],
  nw: [-1, -1],
  se: [1, 1],
  sw: [-1, 1],
};

const getArtboardBoxResizeSession = (
  editor: Editor,
  requestedNodeIds: readonly string[],
  handle: ResizeHandle | undefined
): ArtboardBoxResizeSession | null | undefined => {
  if (!(
    requestedNodeIds.length === 1 &&
    isArtboardNode(editor.getNode(requestedNodeIds[0])) &&
    editor.getNodeResizeMode(requestedNodeIds[0]) === "bounds" &&
    handle
  )) {
    return undefined;
  }

  const artboardNode = editor.getNode(requestedNodeIds[0]);
  const bbox = artboardNode ? editor.getNodeWorldBounds(artboardNode.id) : null;

  if (!(artboardNode?.type === "artboard" && bbox)) {
    return null;
  }

  return {
    baseBBox: { ...bbox },
    baseNode: { ...artboardNode },
    handle,
    mode: "artboard-box",
    nodeIds: [artboardNode.id],
  };
};

const getSingleNodeResizeSession = (
  editor: Editor,
  {
    anchorCanvas,
    direction,
    handle,
    includesContainerSelection,
    nodeIds,
  }: {
    anchorCanvas: Point;
    direction?: ResizeDirection;
    handle?: ResizeHandle;
    includesContainerSelection: boolean;
    nodeIds: readonly string[];
  }
):
  | RasterBoxResizeSession
  | RasterScaleResizeSession
  | ShapeBoxResizeSession
  | SingleScaleResizeSession
  | null
  | undefined => {
  if (!(nodeIds.length === 1 && !includesContainerSelection)) {
    return undefined;
  }

  const resizedNodeId = nodeIds[0];
  const resizedNode = editor.getNode(resizedNodeId);
  const bbox = resizedNode
    ? editor.getNodeTransformBounds(resizedNodeId)
    : null;

  if (!(
    resizedNode &&
    bbox &&
    (direction ||
      ((resizedNode.type === "shape" || resizedNode.type === "image") &&
        handle))
  )) {
    return null;
  }

  const resizeMode = editor.getNodeResizeMode(resizedNodeId);
  const centerCanvas =
    "transform" in resizedNode
      ? getNodeWorldCenter(resizedNode, bbox)
      : { ...anchorCanvas };
  const mirroredHandle = handle
    ? getMirroredHandle(resizedNode, handle)
    : undefined;
  const mirroredDirection = direction
    ? getMirroredDirection(resizedNode, direction)
    : undefined;

  if (resizedNode.type === "image" && mirroredHandle) {
    return {
      anchorCanvas: { ...anchorCanvas },
      baseBBox: { ...bbox },
      baseNode: { ...resizedNode },
      handle: mirroredHandle,
      mode: "raster-box",
      nodeIds: [resizedNodeId],
    };
  }

  if (resizedNode.type === "image" && mirroredDirection) {
    return {
      anchorCanvas: { ...anchorCanvas },
      baseBBox: { ...bbox },
      baseNode: { ...resizedNode },
      centerCanvas,
      direction: [mirroredDirection[0], mirroredDirection[1]],
      mode: "raster-scale",
      nodeIds: [resizedNodeId],
    };
  }

  if (
    resizeMode === "bounds" &&
    resizedNode.type === "shape" &&
    mirroredHandle
  ) {
    return {
      anchorCanvas: { ...anchorCanvas },
      baseBBox: { ...bbox },
      baseNode: { ...resizedNode },
      handle: mirroredHandle,
      mode: "shape-box",
      nodeIds: [resizedNodeId],
    };
  }

  if (!(
    mirroredDirection &&
    (resizeMode === "scale" ||
      (resizeMode === "bounds" && resizedNode.type === "shape"))
  )) {
    return null;
  }

  return {
    anchorCanvas: { ...anchorCanvas },
    baseBBox: { ...bbox },
    baseNode: { ...resizedNode },
    centerCanvas,
    direction: [mirroredDirection[0], mirroredDirection[1]],
    mode: "single-scale",
    nodeIds: [resizedNodeId],
    pathEditing: editor.isPathEditing(resizedNodeId),
  };
};

const isAggregateResizeSession = (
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

  editor.setSelectionDragPreview({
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
  editor.setSelectionDragPreview({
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

export const beginResizeSelection = (
  editor: Editor,
  {
    anchorCanvas = undefined,
    direction = undefined,
    handle = undefined,
    nodeId = undefined,
    nodeIds = undefined,
    pointerCanvas = undefined,
  }: {
    anchorCanvas?: Point;
    direction?: ResizeDirection;
    handle?: ResizeHandle;
    nodeId?: string;
    nodeIds?: readonly string[];
    pointerCanvas?: Point;
  } = {}
): ResizeSelectionSession | null => {
  return measurePerf(PERF_SPANS.transformResizeBegin, () => {
    const session = beginResizeSelectionMeasured(editor, {
      anchorCanvas,
      direction,
      handle,
      nodeId,
      nodeIds,
    });

    if (!session) {
      return session;
    }

    return {
      ...session,
      baseSnapBounds:
        "handle" in session && session.handle
          ? getNodeSnapBounds(editor, session.nodeIds[0])
          : null,
      startPointCanvas: pointerCanvas ? { ...pointerCanvas } : null,
    };
  });
};

const beginResizeSelectionMeasured = (
  editor: Editor,
  {
    anchorCanvas = undefined,
    direction = undefined,
    handle = undefined,
    nodeId = undefined,
    nodeIds = undefined,
  }: {
    anchorCanvas?: Point;
    direction?: ResizeDirection;
    handle?: ResizeHandle;
    nodeId?: string;
    nodeIds?: readonly string[];
  } = {}
): ResizeSelectionSession | null => {
  const requestedNodeIds: string[] =
    nodeIds?.filter((currentNodeId) => editor.getNode(currentNodeId)) ||
    (nodeId
      ? [nodeId].filter((currentNodeId) => editor.getNode(currentNodeId))
      : null) ||
    editor.selectedNodeIds;
  const resolvedNodeIds = editor.getEffectiveSelectionNodeIds(requestedNodeIds);
  const includesContainerSelection = requestedNodeIds.some((currentNodeId) => {
    return isContainerNode(editor.getNode(currentNodeId));
  });

  if (!(resolvedNodeIds.length > 0 && anchorCanvas)) {
    return null;
  }

  const artboardSession = getArtboardBoxResizeSession(
    editor,
    requestedNodeIds,
    handle
  );

  if (artboardSession !== undefined) {
    return artboardSession;
  }

  const singleNodeSession = getSingleNodeResizeSession(editor, {
    anchorCanvas,
    direction,
    handle,
    includesContainerSelection,
    nodeIds: resolvedNodeIds,
  });

  if (singleNodeSession !== undefined) {
    return singleNodeSession;
  }

  const selectionBounds = editor.getSelectionBounds(requestedNodeIds);
  const baseNodes = new Map<string, BaseNodeWithBBox>();

  for (const resolvedNodeId of resolvedNodeIds) {
    const baseNode = editor.getNode(resolvedNodeId);
    const bbox = baseNode
      ? editor.getNodeTransformBounds(resolvedNodeId)
      : null;

    if (baseNode && bbox) {
      baseNodes.set(resolvedNodeId, { ...baseNode, bbox });
    }
  }

  return {
    anchorCanvas: { ...anchorCanvas },
    baseNodes,
    centerCanvas: selectionBounds
      ? {
          x: (selectionBounds.minX + selectionBounds.maxX) / 2,
          y: (selectionBounds.minY + selectionBounds.maxY) / 2,
        }
      : { ...anchorCanvas },
    mode: "aggregate",
    nodeIds: resolvedNodeIds.filter((resolvedNodeId: string) => {
      return editor.getNodeTransformBounds(resolvedNodeId);
    }),
    pivotCanvas: { ...anchorCanvas },
    previewNodeIds: requestedNodeIds,
    previewScale: 1,
  };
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
        snap && editor.snappingEnabled
          ? getSnappedResizePoint(editor, session, pointCanvas)
          : clearResizeSnap(editor, pointCanvas),
      preserveAspectRatio,
      preview,
      scale,
    })
  );
};

const clearResizeSnap = (editor: Editor, pointCanvas: Point | undefined) => {
  editor.setSnapGuides([]);
  return pointCanvas;
};

/**
 * Snaps the dragged handle of an unrotated box resize to nearby edges and
 * centers along the axes that handle controls.
 */
const getSnappedResizePoint = (
  editor: Editor,
  session: ResizeSelectionSession | null | undefined,
  pointCanvas: Point | undefined
) => {
  if (!(
    pointCanvas &&
    session &&
    "handle" in session &&
    session.baseSnapBounds &&
    !session.baseNode.transform?.rotation
  )) {
    return clearResizeSnap(editor, pointCanvas);
  }

  const handle = session.handle;
  session.snapTargets ??= getSnapTargets(editor, session.nodeIds);
  const result = snapPoint(pointCanvas, session.snapTargets, {
    axes: {
      x: handle.endsWith("e") || handle.endsWith("w"),
      y: handle.startsWith("n") || handle.startsWith("s"),
    },
    span: session.baseSnapBounds,
    threshold: SNAP_SCREEN_PX / editor.zoom,
  });

  editor.setSnapGuides(result.guides);
  return result.point;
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

    editor.updateNode(session.nodeIds[0], nodeUpdate);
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

    editor.updateNode(nodeId, nodeUpdate);
    return [nodeId];
  }

  if (session.mode === "single-scale") {
    if (!Number.isFinite(scale)) {
      return [];
    }

    const nodeId = session.nodeIds[0];

    editor.updateNode(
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

export const commitResizeSelection = (
  editor: Editor,
  session: ResizeSelectionSession | null | undefined
) => {
  return measurePerf(PERF_SPANS.transformResizeCommit, () => {
    editor.setSnapGuides([]);

    if (session?.mode === "raster-scale" || session?.mode === "raster-box") {
      const nodeId = session.nodeIds[0];
      const nodeUpdate = session.previewNodeUpdate;

      if (!(nodeId && nodeUpdate)) {
        editor.setSelectionDragPreview(null);
        return [];
      }

      return editor
        .resizeRaster(nodeId, {
          height:
            typeof nodeUpdate.height === "number"
              ? nodeUpdate.height
              : undefined,
          transform: nodeUpdate.transform,
          width:
            typeof nodeUpdate.width === "number" ? nodeUpdate.width : undefined,
        })
        .then((didResize: boolean) => (didResize ? [nodeId] : []));
    }

    if (session?.mode === "shape-box") {
      const nodeId = session.nodeIds[0];
      const nodeUpdate = session.previewNodeUpdate;

      editor.setSelectionDragPreview(null);
      editor.run(() => {
        if (nodeId && nodeUpdate) {
          editor.updateNode(nodeId, nodeUpdate);
        }

        scaleSessionMasks(editor, session);
      });
      return nodeId && nodeUpdate ? [nodeId] : [];
    }

    if (!isAggregateResizeSession(session)) {
      editor.setSelectionDragPreview(null);

      editor.run(() => scaleSessionMasks(editor, session));
      return [];
    }

    const scale = session.previewScale;
    editor.setSelectionDragPreview(null);

    if (!Number.isFinite(scale) || scale === 1) {
      return [];
    }

    // Containers whose children bake the scale carry their shadows along.
    const containers = getBakedEffectContainers(
      editor,
      editor.selectedNodeIds,
      session.nodeIds
    );

    editor.run(() => {
      editor.updateNodes(
        [...session.nodeIds, ...containers.keys()],
        (node: NodeDocument) => {
          const containerEffects = containers.get(node.id);

          if (containerEffects) {
            return { effects: scaleEffects(containerEffects, scale) };
          }

          const baseNode = session.baseNodes.get(node.id);

          if (!baseNode) {
            return node;
          }

          return getScaledGroupNodeUpdate(
            baseNode,
            baseNode.bbox,
            session.pivotCanvas,
            scale
          );
        }
      );
      scaleResizedMasks(editor, session.baseNodes.values());
      carryMasks(
        editor,
        session.previewNodeIds,
        scaleAbout(session.pivotCanvas, scale)
      );
    });

    return session.nodeIds;
  });
};

// Single-layer resizes edit the node live, so linked masks catch up once
// from the gesture's base node.
const scaleSessionMasks = (
  editor: Editor,
  session: ResizeSelectionSession | null | undefined
) => {
  if (session && "baseNode" in session && !session.masksScaled) {
    session.masksScaled = true;
    scaleResizedMasks(editor, [session.baseNode]);
  }
};

export const resizeSelectionFromCorner = (
  editor: Editor,
  { corner = "se", scale = 1 }: { corner?: ResizeCorner; scale?: number } = {}
) => {
  const requestedSelectedNodeIds = editor.selectedNodeIds.filter(
    (nodeId: string) => editor.getNode(nodeId)
  );
  const effectiveSelectedNodeIds = editor.getEffectiveSelectionNodeIds();
  const includesContainerSelection = requestedSelectedNodeIds.some(
    (nodeId: string) => isContainerNode(editor.getNode(nodeId))
  );

  if (effectiveSelectedNodeIds.length === 0) {
    return [];
  }

  const direction = CORNER_DIRECTION[corner];

  if (!direction) {
    return [];
  }

  if (effectiveSelectedNodeIds.length === 1 && !includesContainerSelection) {
    const selectedNode = editor.getNode(effectiveSelectedNodeIds[0]);
    const bbox = selectedNode?.id
      ? editor.getNodeTransformBounds(selectedNode.id)
      : null;

    if (!(selectedNode && bbox && "transform" in selectedNode)) {
      return [];
    }

    const resizeSession = beginResizeSelection(editor, {
      anchorCanvas: getNodeWorldPoint(
        selectedNode,
        bbox,
        getCornerPointFromBounds(bbox, getResizeCorner(direction, true))
      ),
      direction,
      nodeId: selectedNode.id,
    });

    if (
      resizeSession &&
      "mode" in resizeSession &&
      resizeSession.mode === "raster-scale"
    ) {
      updateResizeSelection(editor, resizeSession, {
        queueRefresh: true,
        scale,
      });
      return commitResizeSelection(editor, resizeSession);
    }

    return editor.run(() => {
      const resizedNodeIds = updateResizeSelection(editor, resizeSession, {
        queueRefresh: true,
        scale,
      });

      scaleSessionMasks(editor, resizeSession);
      return resizedNodeIds;
    });
  }

  const selectionNodeIds =
    effectiveSelectedNodeIds.length > 0
      ? effectiveSelectedNodeIds
      : editor.selectedNodeIds;
  const effectiveSelectionBounds = editor.getSelectionBounds(selectionNodeIds);

  if (!effectiveSelectionBounds) {
    return [];
  }

  const resizeSession = beginResizeSelection(editor, {
    anchorCanvas: getResizeAnchorFromBounds(
      effectiveSelectionBounds,
      direction
    ),
    nodeIds:
      requestedSelectedNodeIds.length > 0
        ? requestedSelectedNodeIds
        : effectiveSelectedNodeIds,
  });

  updateResizeSelection(editor, resizeSession, {
    queueRefresh: true,
    scale,
  });

  return commitResizeSelection(editor, resizeSession);
};
