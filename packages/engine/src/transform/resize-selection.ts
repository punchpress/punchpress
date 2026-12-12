import {
  getBakedEffectContainers,
  scaleEffects,
} from "../effects/effect-transform";
import {
  carryMasks,
  scaleAbout,
  scaleResizedMasks,
} from "../masks/mask-rebase";
import {
  buildNodeCapabilityGeometry,
  getNodeFrameFromGeometry,
} from "../nodes/node-capabilities";
import { isArtboardNode, isContainerNode } from "../nodes/node-tree";
import { measurePerf } from "../perf/perf-hooks";
import { PERF_SPANS } from "../perf/perf-labels";
import {
  getCornerPointFromBounds,
  getResizeAnchorFromBounds,
  getResizeCorner,
  getResizedNodeUpdate,
  getScaledGroupNodeUpdate,
  getScaledPathEditingNodeUpdate,
} from "../primitives/group-resize";
import { clamp } from "../primitives/math";
import { getNodeWorldCenter } from "../primitives/resize-from-center";
import { getNodeWorldPoint } from "../primitives/rotation";
import { getResizedShapeNodeUpdate } from "../primitives/shape-resize";
import { getRasterBoxResizeUpdate } from "../raster/resize";
import { SNAP_SCREEN_PX, snapPoint } from "../snapping/snap-match";
import { getNodeSnapBounds, getSnapTargets } from "../snapping/snap-targets";

const CORNER_DIRECTION = {
  ne: [1, -1],
  nw: [-1, -1],
  se: [1, 1],
  sw: [-1, 1],
} as const;

const MIN_RESIZE_SCALE = 0.001;
const MAX_RESIZE_SCALE = 20;

const getResizedArtboardNodeUpdate = (
  node,
  bbox,
  pointCanvas,
  { fromCenter = false, handle }
) => {
  if (!(node && bbox && pointCanvas && handle)) {
    return null;
  }

  let minX = bbox.minX;
  let maxX = bbox.maxX;
  let minY = bbox.minY;
  let maxY = bbox.maxY;

  if (fromCenter) {
    const centerX = (bbox.minX + bbox.maxX) / 2;
    const centerY = (bbox.minY + bbox.maxY) / 2;

    if (handle.endsWith("w") || handle.endsWith("e")) {
      const halfWidth = Math.max(Math.abs(pointCanvas.x - centerX), 0.5);
      minX = centerX - halfWidth;
      maxX = centerX + halfWidth;
    }

    if (handle.startsWith("n") || handle.startsWith("s")) {
      const halfHeight = Math.max(Math.abs(pointCanvas.y - centerY), 0.5);
      minY = centerY - halfHeight;
      maxY = centerY + halfHeight;
    }
  } else if (handle.endsWith("w")) {
    minX = Math.min(pointCanvas.x, bbox.maxX - 1);
  } else if (handle.endsWith("e")) {
    maxX = Math.max(pointCanvas.x, bbox.minX + 1);
  }

  if (handle.startsWith("n")) {
    minY = Math.min(pointCanvas.y, bbox.maxY - 1);
  } else if (handle.startsWith("s")) {
    maxY = Math.max(pointCanvas.y, bbox.minY + 1);
  }

  return {
    height: Math.round((maxY - minY) * 100) / 100,
    transform: {
      x: Math.round(minX * 100) / 100,
      y: Math.round(minY * 100) / 100,
    },
    width: Math.round((maxX - minX) * 100) / 100,
  };
};

const getArtboardBoxResizeSession = (editor, requestedNodeIds, handle) => {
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

  if (!(artboardNode && bbox)) {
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

// Handles come from the on-screen frame; a mirrored node's local frame runs
// the other way on each flipped axis.
const getMirroredHandle = (node, handle: string) => {
  const flipX = (node.transform?.scaleX ?? 1) < 0;
  const flipY = (node.transform?.scaleY ?? 1) < 0;

  return handle.replace(/[nsew]/g, (side) => {
    if (flipY && (side === "n" || side === "s")) {
      return side === "n" ? "s" : "n";
    }

    if (flipX && (side === "e" || side === "w")) {
      return side === "e" ? "w" : "e";
    }

    return side;
  });
};

const getMirroredDirection = (node, direction: number[]) => {
  return [
    direction[0] * Math.sign(node.transform?.scaleX ?? 1),
    direction[1] * Math.sign(node.transform?.scaleY ?? 1),
  ];
};

const getSingleNodeResizeSession = (
  editor,
  { anchorCanvas, direction, handle, includesContainerSelection, nodeIds }
) => {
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
  const centerCanvas = getNodeWorldCenter(resizedNode, bbox);
  const mirroredHandle = handle
    ? getMirroredHandle(resizedNode, handle)
    : handle;
  const mirroredDirection = direction
    ? getMirroredDirection(resizedNode, direction)
    : direction;

  if (resizedNode.type === "image" && handle) {
    return {
      anchorCanvas: { ...anchorCanvas },
      baseBBox: { ...bbox },
      baseNode: { ...resizedNode },
      handle: mirroredHandle,
      mode: "raster-box",
      nodeIds: [resizedNodeId],
    };
  }

  if (resizedNode.type === "image" && direction) {
    return {
      anchorCanvas: { ...anchorCanvas },
      baseBBox: { ...bbox },
      baseNode: { ...resizedNode },
      centerCanvas,
      direction: [...mirroredDirection],
      mode: "raster-scale",
      nodeIds: [resizedNodeId],
    };
  }

  if (resizeMode === "bounds" && resizedNode.type === "shape" && handle) {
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
    resizeMode === "scale" ||
    (resizeMode === "bounds" && resizedNode.type === "shape" && direction)
  )) {
    return null;
  }

  return {
    anchorCanvas: { ...anchorCanvas },
    baseBBox: { ...bbox },
    baseNode: { ...resizedNode },
    centerCanvas,
    direction: [...mirroredDirection],
    nodeIds: [resizedNodeId],
    pathEditing: editor.isPathEditing(resizedNodeId),
  };
};

const isAggregateResizeSession = (session) => {
  return Boolean(session?.baseNodes);
};

const mergeNodeUpdate = (node, nodeUpdate) => {
  return {
    ...node,
    ...nodeUpdate,
    transform: {
      ...node.transform,
      ...(nodeUpdate?.transform || {}),
    },
  };
};

const getShapeBoxResizePreview = (baseNode, nodeUpdate) => {
  if (!(baseNode && nodeUpdate)) {
    return null;
  }

  const previewNode = mergeNodeUpdate(baseNode, nodeUpdate);
  const geometry = buildNodeCapabilityGeometry(previewNode);

  return {
    renderFrame: getNodeFrameFromGeometry(previewNode, geometry, "render"),
    transformFrame: getNodeFrameFromGeometry(
      previewNode,
      geometry,
      "transform"
    ),
  };
};

const setShapeBoxResizePreview = (editor, session, nodeUpdate) => {
  const nodeId = session?.nodeIds?.[0];
  const frames = getShapeBoxResizePreview(session?.baseNode, nodeUpdate);

  if (!(nodeId && frames?.renderFrame && frames?.transformFrame)) {
    return [];
  }

  session.previewNodeUpdate = nodeUpdate;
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

const setResizeSelectionPreview = (editor, session, scale) => {
  if (!(isAggregateResizeSession(session) && Number.isFinite(scale))) {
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
  editor,
  {
    anchorCanvas = undefined,
    direction = undefined,
    handle = undefined,
    nodeId = undefined,
    nodeIds = undefined,
    pointerCanvas = undefined,
  } = {}
) => {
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
  editor,
  {
    anchorCanvas = undefined,
    direction = undefined,
    handle = undefined,
    nodeId = undefined,
    nodeIds = undefined,
  } = {}
) => {
  const requestedNodeIds =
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

  return {
    anchorCanvas: { ...anchorCanvas },
    centerCanvas: selectionBounds
      ? {
          x: (selectionBounds.minX + selectionBounds.maxX) / 2,
          y: (selectionBounds.minY + selectionBounds.maxY) / 2,
        }
      : { ...anchorCanvas },
    pivotCanvas: { ...anchorCanvas },
    baseNodes: new Map(
      resolvedNodeIds.flatMap((resolvedNodeId) => {
        const baseNode = editor.getNode(resolvedNodeId);
        const bbox = baseNode
          ? editor.getNodeTransformBounds(resolvedNodeId)
          : null;

        if (!(baseNode && bbox)) {
          return [];
        }

        return [[resolvedNodeId, { ...baseNode, bbox }]];
      })
    ),
    nodeIds: resolvedNodeIds.filter((resolvedNodeId) => {
      return editor.getNodeTransformBounds(resolvedNodeId);
    }),
    previewNodeIds: requestedNodeIds,
    previewScale: 1,
  };
};

export const updateResizeSelection = (
  editor,
  session,
  {
    fromCenter = false,
    pointCanvas = undefined,
    preserveAspectRatio = false,
    preview = false,
    queueRefresh: _queueRefresh = undefined,
    scale = undefined,
    snap = false,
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

const BOX_RESIZE_MODES = new Set(["artboard-box", "raster-box", "shape-box"]);

const clearResizeSnap = (editor, pointCanvas) => {
  editor.setSnapGuides([]);
  return pointCanvas;
};

/**
 * Snaps the dragged handle of an unrotated box resize to nearby edges and
 * centers along the axes that handle controls.
 */
const getSnappedResizePoint = (editor, session, pointCanvas) => {
  const handle = session?.handle;

  if (!(
    pointCanvas &&
    handle &&
    session.baseSnapBounds &&
    BOX_RESIZE_MODES.has(session.mode) &&
    !session.baseNode?.transform?.rotation
  )) {
    return clearResizeSnap(editor, pointCanvas);
  }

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

/**
 * Uniform scale for the pointer relative to where the drag began, measured
 * from the opposite anchor, or from the center when scaling from center.
 */
const getPointerResizeScale = (session, pointCanvas, fromCenter) => {
  const pivot = fromCenter ? session.centerCanvas : session.anchorCanvas;
  const start = session.startPointCanvas;

  if (!(pointCanvas && start && pivot)) {
    return null;
  }

  const startDistance = Math.hypot(start.x - pivot.x, start.y - pivot.y);

  if (startDistance < 1e-6) {
    return null;
  }

  return clamp(
    Math.hypot(pointCanvas.x - pivot.x, pointCanvas.y - pivot.y) /
      startDistance,
    MIN_RESIZE_SCALE,
    MAX_RESIZE_SCALE
  );
};

/**
 * Where the opposite corner lands so scaling about it matches scaling about
 * the center.
 */
const getScaledFixedAnchor = (session, scale, fromCenter) => {
  const { anchorCanvas, centerCanvas } = session;

  if (!(fromCenter && centerCanvas)) {
    return anchorCanvas;
  }

  return {
    x: centerCanvas.x + (anchorCanvas.x - centerCanvas.x) * scale,
    y: centerCanvas.y + (anchorCanvas.y - centerCanvas.y) * scale,
  };
};

const updateResizeSelectionMeasured = (
  editor,
  session,
  {
    fromCenter = false,
    pointCanvas = undefined,
    preserveAspectRatio = false,
    preview = false,
    scale: requestedScale = undefined,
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

  if ("direction" in session) {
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

export const commitResizeSelection = (editor, session) => {
  return measurePerf(PERF_SPANS.transformResizeCommit, () => {
    editor.setSnapGuides([]);

    if (session?.mode === "raster-scale" || session?.mode === "raster-box") {
      const nodeId = session.nodeIds?.[0];
      const nodeUpdate = session.previewNodeUpdate;

      if (!(nodeId && nodeUpdate)) {
        editor.setSelectionDragPreview(null);
        return [];
      }

      return editor
        .resizeRaster(nodeId, {
          height: nodeUpdate.height,
          transform: nodeUpdate.transform,
          width: nodeUpdate.width,
        })
        .then((didResize) => (didResize ? [nodeId] : []));
    }

    if (session?.mode === "shape-box") {
      const nodeId = session.nodeIds?.[0];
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
      editor.updateNodes([...session.nodeIds, ...containers.keys()], (node) => {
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
      });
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
const scaleSessionMasks = (editor, session) => {
  if (session?.baseNode && !session.masksScaled) {
    session.masksScaled = true;
    scaleResizedMasks(editor, [session.baseNode]);
  }
};

export const resizeSelectionFromCorner = (
  editor,
  { corner = "se", scale = 1 } = {}
) => {
  const requestedSelectedNodeIds = editor.selectedNodeIds.filter((nodeId) => {
    return editor.getNode(nodeId);
  });
  const effectiveSelectedNodeIds = editor.getEffectiveSelectionNodeIds();
  const includesContainerSelection = requestedSelectedNodeIds.some((nodeId) => {
    return isContainerNode(editor.getNode(nodeId));
  });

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

    if (!(selectedNode && bbox)) {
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
