import type { NodeDocument } from "@punchpress/punch-schema";
import {
  getBakedEffectContainers,
  rotateEffects,
} from "../../appearance/effects/effect-transform";
import { carryMasks, rotateAbout } from "../../appearance/masks/mask-rebase";
import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { Editor } from "../../editor";
import { isContainerNode } from "../../nodes/node-tree";
import type { BoundsEdges } from "../../nodes/primitives/geometry-types";
import { getRotatedNodeUpdate } from "../../nodes/primitives/rotation";
import {
  getTransformNumber,
  getWorldRotateNodeUpdate,
} from "./rotate-world-math";
import type {
  BaseNodeWithBBox,
  RotateSelectionSession,
} from "./transform-session-types";

const getBoundsCenter = (bounds: BoundsEdges | null | undefined) => {
  if (!bounds) {
    return null;
  }

  return {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  };
};

const getRotateSelectionCenter = (
  editor: Editor,
  requestedNodeIds: readonly string[],
  resolvedNodeIds: readonly string[]
) => {
  // oxlint-disable-next-line punchpress/no-engine-frame-geometry -- the pivot is the frame center, which rotation does not move
  const selectionFrame = editor.getSelectionTransformFrame(requestedNodeIds);
  const frameCenter = getBoundsCenter(selectionFrame?.bounds);

  if (frameCenter) {
    return frameCenter;
  }

  return getBoundsCenter(editor.getSelectionBounds(resolvedNodeIds));
};

export const beginRotateSelection = (
  editor: Editor,
  {
    nodeId = undefined,
    nodeIds = undefined,
  }: { nodeId?: string; nodeIds?: readonly string[] } = {}
): RotateSelectionSession | null => {
  return measurePerf(PERF_SPANS.transformRotateBegin, () =>
    beginRotateSelectionMeasured(editor, { nodeId, nodeIds })
  );
};

const beginRotateSelectionMeasured = (
  editor: Editor,
  {
    nodeId = undefined,
    nodeIds = undefined,
  }: { nodeId?: string; nodeIds?: readonly string[] } = {}
): RotateSelectionSession | null => {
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

  if (
    resolvedNodeIds.length === 0 ||
    requestedNodeIds.some(
      (currentNodeId) => editor.getNodeRotateMode(currentNodeId) === "none"
    )
  ) {
    return null;
  }

  const baseNodes = new Map<string, BaseNodeWithBBox>();

  for (const currentNodeId of resolvedNodeIds) {
    const rotatedNode = editor.getNode(currentNodeId);
    const bbox = rotatedNode
      ? editor.getNodeTransformBounds(currentNodeId) ||
        // oxlint-disable-next-line punchpress/no-engine-frame-geometry -- rotation math wants the unrotated box
        editor.getNodeFrame(currentNodeId)?.bounds
      : null;

    if (!(rotatedNode && bbox)) {
      continue;
    }

    baseNodes.set(currentNodeId, {
      bbox: { ...bbox },
      ...rotatedNode,
    });
  }

  if (baseNodes.size === 0) {
    return null;
  }

  const selectionCenter = getRotateSelectionCenter(
    editor,
    requestedNodeIds,
    resolvedNodeIds
  );

  if (!selectionCenter) {
    return null;
  }

  if (
    requestedNodeIds.length === 1 &&
    !includesContainerSelection &&
    editor.getNodeRotateMode(requestedNodeIds[0]) === "self"
  ) {
    return {
      baseNodes,
      mode: "live",
      nodeIds: [...resolvedNodeIds],
      selectionCenter,
    };
  }

  return {
    baseNodes,
    // Containers whose children bake the rotation rotate their shadows too.
    effectContainers: getBakedEffectContainers(
      editor,
      requestedNodeIds,
      resolvedNodeIds
    ),
    mode: "aggregate",
    nodeIds: [...resolvedNodeIds],
    previewDeltaRotation: 0,
    previewNodeIds: requestedNodeIds,
    selectionCenter,
  };
};

const ROTATION_SNAP_DEGREES = 15;

/**
 * Snaps a single node to absolute 15 degree angles, and a multi-selection to
 * 15 degree steps of the drag, since a group has no shared angle.
 */
const getSnappedDeltaRotation = (
  session: RotateSelectionSession,
  deltaRotation: number
) => {
  const baseRotation =
    session.mode === "live" && session.baseNodes.size === 1
      ? getTransformNumber([...session.baseNodes.values()][0], "rotation")
      : 0;
  const snapped =
    Math.round((baseRotation + deltaRotation) / ROTATION_SNAP_DEGREES) *
    ROTATION_SNAP_DEGREES;

  return snapped - baseRotation;
};

export const updateRotateSelection = (
  editor: Editor,
  session: RotateSelectionSession | null | undefined,
  {
    deltaRotation: requestedDeltaRotation = 0,
    queueRefresh: _queueRefresh = undefined,
    snapAngle = false,
  }: {
    deltaRotation?: number;
    queueRefresh?: boolean;
    snapAngle?: boolean;
  } = {}
) => {
  return measurePerf(PERF_SPANS.transformRotateUpdate, () => {
    if (!(session && Number.isFinite(requestedDeltaRotation))) {
      return [];
    }

    const deltaRotation = snapAngle
      ? getSnappedDeltaRotation(session, requestedDeltaRotation)
      : requestedDeltaRotation;

    if (session.mode === "aggregate") {
      session.previewDeltaRotation = deltaRotation;
      const previewNodeIds = session.previewNodeIds || session.nodeIds;

      applyAggregateRotation(editor, session, deltaRotation);
      editor.setSelectionDragPreview(null);

      return previewNodeIds;
    }

    editor.updateNodes(session.nodeIds, (node: NodeDocument) => {
      const baseNode = session.baseNodes.get(node.id);

      if (!baseNode) {
        return node;
      }

      return getRotatedNodeUpdate(
        baseNode,
        baseNode.bbox,
        session.selectionCenter,
        deltaRotation
      );
    });

    return session.nodeIds;
  });
};

export const commitRotateSelection = (
  editor: Editor,
  session: RotateSelectionSession | null | undefined
) => {
  return measurePerf(PERF_SPANS.transformRotateCommit, () => {
    if (!session) {
      editor.setSelectionDragPreview(null);
      return [];
    }

    if (session.mode !== "aggregate") {
      return session.nodeIds || [];
    }

    const deltaRotation = session.previewDeltaRotation || 0;
    editor.setSelectionDragPreview(null);

    if (!Number.isFinite(deltaRotation) || deltaRotation === 0) {
      return [];
    }

    editor.run(() => {
      applyAggregateRotation(editor, session, deltaRotation);
      carryMasks(
        editor,
        session.previewNodeIds,
        rotateAbout(session.selectionCenter, deltaRotation)
      );
    });

    return session.nodeIds;
  });
};

const applyAggregateRotation = (
  editor: Editor,
  session: Extract<RotateSelectionSession, { mode: "aggregate" }>,
  deltaRotation: number
) => {
  const containers = session.effectContainers ?? new Map();

  editor.updateNodes(
    [...session.nodeIds, ...containers.keys()],
    (node: NodeDocument) => {
      const containerEffects = containers.get(node.id);

      if (containerEffects) {
        return { effects: rotateEffects(containerEffects, deltaRotation) };
      }

      const baseNode = session.baseNodes.get(node.id);

      if (!baseNode) {
        return node;
      }

      return getWorldRotateNodeUpdate(
        editor,
        baseNode,
        baseNode.bbox,
        session.baseNodes,
        session.selectionCenter,
        deltaRotation
      );
    }
  );
};

export const rotateSelectionBy = (
  editor: Editor,
  {
    deltaRotation = 0,
    queueRefresh = true,
  }: { deltaRotation?: number; queueRefresh?: boolean } = {}
) => {
  const selectedNodeIds = editor.selectedNodeIds.filter((nodeId: string) => {
    return editor.getNode(nodeId);
  });
  const effectiveSelectedNodeIds =
    editor.getEffectiveSelectionNodeIds(selectedNodeIds);

  if (!(
    effectiveSelectedNodeIds.length > 0 && Number.isFinite(deltaRotation)
  )) {
    return [];
  }

  const rotateSession = beginRotateSelection(editor, {
    nodeIds: selectedNodeIds,
  });

  updateRotateSelection(editor, rotateSession, {
    deltaRotation,
    queueRefresh,
  });

  return commitRotateSelection(editor, rotateSession);
};
