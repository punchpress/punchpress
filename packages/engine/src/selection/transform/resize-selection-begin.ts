import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { Editor } from "../../editor";
import { isArtboardNode, isContainerNode } from "../../nodes/node-tree";
import type {
  Point,
  ResizeDirection,
  ResizeHandle,
} from "../../nodes/primitives/geometry-types";
import { getNodeWorldCenter } from "../../nodes/primitives/resize-from-center";
import { getNodeSnapBounds } from "../snapping/snap-targets";
import {
  getMirroredDirection,
  getMirroredHandle,
} from "./resize-selection-helpers";
import type {
  ArtboardBoxResizeSession,
  BaseNodeWithBBox,
  RasterBoxResizeSession,
  RasterScaleResizeSession,
  ResizeSelectionSession,
  ShapeBoxResizeSession,
  SingleScaleResizeSession,
} from "./transform-session-types";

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
