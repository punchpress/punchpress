import { getDescendantLeafNodeIds, isArtboardNode } from "../nodes/node-tree";
import { getNodeX, getNodeY } from "../nodes/text/model";
import { measurePerf } from "../perf/perf-hooks";
import { PERF_SPANS } from "../perf/perf-labels";
import { round } from "../primitives/math";
import { SNAP_SCREEN_PX, snapBounds } from "../snapping/snap-match";
import { getSnapTargets, getUnionSnapBounds } from "../snapping/snap-targets";

export const beginMoveSelection = (editor, { nodeId = undefined, nodeIds = undefined } = {}) => {
  const requestedNodeIds =
    nodeIds?.filter((currentNodeId) => editor.getNode(currentNodeId)) ||
    (nodeId
      ? [nodeId].filter((currentNodeId) => editor.getNode(currentNodeId))
      : null) ||
    editor.selectedNodeIds;
  const resolvedNodeIds = [
    ...new Set(
      editor.getEffectiveSelectionNodeIds(requestedNodeIds).flatMap((id) => {
        const node = editor.getNode(id);

        return isArtboardNode(node)
          ? [id, ...getDescendantLeafNodeIds(editor.nodes, id)]
          : [id];
      })
    ),
  ];

  if (resolvedNodeIds.length === 0) {
    return null;
  }

  const baseBBoxes = new Map();
  const baseTransforms = new Map();

  for (const currentNodeId of resolvedNodeIds) {
    const movedNode = editor.getNode(currentNodeId);
    const bbox = editor.getNodeRenderBounds(currentNodeId);

    if (!(bbox && movedNode)) {
      continue;
    }

    baseBBoxes.set(currentNodeId, { ...bbox });
    baseTransforms.set(currentNodeId, {
      x: getNodeX(movedNode),
      y: getNodeY(movedNode),
    });
  }

  if (baseBBoxes.size === 0) {
    return null;
  }

  // Membership is fixed for the gesture; previews reuse these by identity so
  // placement resolution is cached across delta-only updates.
  return {
    baseBBoxes,
    baseSnapBounds: getUnionSnapBounds(editor, requestedNodeIds),
    baseTransforms,
    effectiveNodeIdSet: new Set(resolvedNodeIds),
    nodeIds: [...resolvedNodeIds],
    previewNodeIdSet: new Set([...resolvedNodeIds, ...requestedNodeIds]),
    previewNodeIds: [...requestedNodeIds],
    previewDelta: { x: 0, y: 0 },
    snapTargets: null,
  };
};

const setMoveSelectionPreview = (editor, session, nextDelta) => {
  if (!session) {
    return [];
  }

  const resolvedDelta = {
    x: round(nextDelta.x, 2),
    y: round(nextDelta.y, 2),
  };

  const previewNodeIds = session.previewNodeIds;

  measurePerf(PERF_SPANS.transformMovePreviewSet, () => {
    session.previewDelta = resolvedDelta;
    editor.setSelectionDragPreview({
      delta: resolvedDelta,
      effectiveNodeIdSet: session.effectiveNodeIdSet,
      nodeIdSet: session.previewNodeIdSet,
      nodeIds: previewNodeIds,
    });
  });

  return previewNodeIds;
};

const getAbsoluteMoveDelta = (session, { dragEvents = undefined, left = undefined, top = undefined } = {}) => {
  if (!session) {
    return null;
  }

  if (
    session.nodeIds.length === 1 &&
    Number.isFinite(left) &&
    Number.isFinite(top)
  ) {
    const nodeId = session.nodeIds[0];
    const bbox = session.baseBBoxes.get(nodeId);
    const transform = session.baseTransforms.get(nodeId);

    if (!(bbox && transform)) {
      return null;
    }

    return {
      x: left - bbox.minX - transform.x,
      y: top - bbox.minY - transform.y,
    };
  }

  if (!(dragEvents?.length > 0)) {
    return null;
  }

  const firstNodeId = session.nodeIds[0];
  const firstDragEvent =
    dragEvents.find((item) => item.target?.dataset.nodeId === firstNodeId) ||
    dragEvents[0];
  const bbox = session.baseBBoxes.get(firstNodeId);
  const transform = session.baseTransforms.get(firstNodeId);

  if (!(firstDragEvent && bbox && transform)) {
    return null;
  }

  return {
    x: firstDragEvent.left - bbox.minX - transform.x,
    y: firstDragEvent.top - bbox.minY - transform.y,
  };
};

export const commitMoveSelection = (editor, session) => {
  if (!session) {
    return [];
  }

  const previewDelta = session.previewDelta;

  editor.setSelectionDragPreview(null);

  if (!(previewDelta && (previewDelta.x || previewDelta.y))) {
    return [];
  }

  editor.updateNodes(session.nodeIds, (node) => {
    const baseTransform = session.baseTransforms.get(node.id);

    if (!baseTransform) {
      return node;
    }

    return {
      transform: {
        x: round(baseTransform.x + previewDelta.x, 2),
        y: round(baseTransform.y + previewDelta.y, 2),
      },
    };
  });

  return session.nodeIds;
};

const AXIS_DIRECTIONS = [
  { x: 1, y: 0 },
  { x: Math.SQRT1_2, y: Math.SQRT1_2 },
  { x: 0, y: 1 },
  { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
];

/**
 * Snaps the dragged selection bounds to nearby edges and centers. An axis
 * lock only snaps along its own axis; a diagonal lock does not snap.
 */
const getSnappedMoveOffset = (editor, session, offset, lockAxis: boolean) => {
  const bounds = session.baseSnapBounds;
  const axes = {
    x: !lockAxis || offset.y === 0,
    y: !lockAxis || offset.x === 0,
  };

  if (!(bounds && (axes.x || axes.y))) {
    return { guides: [], offset };
  }

  session.snapTargets ??= getSnapTargets(editor, session.nodeIds);
  const result = snapBounds(
    {
      maxX: bounds.maxX + offset.x,
      maxY: bounds.maxY + offset.y,
      minX: bounds.minX + offset.x,
      minY: bounds.minY + offset.y,
    },
    session.snapTargets,
    { axes, threshold: SNAP_SCREEN_PX / editor.zoom }
  );

  return {
    guides: result.guides,
    offset: { x: offset.x + result.delta.x, y: offset.y + result.delta.y },
  };
};

/** Projects a drag onto the nearest horizontal, vertical, or 45 degree axis. */
const getAxisLockedOffset = (offset) => {
  let best = { x: offset.x, y: 0 };
  let bestLength = -1;

  for (const direction of AXIS_DIRECTIONS) {
    const length = offset.x * direction.x + offset.y * direction.y;

    if (Math.abs(length) > bestLength) {
      bestLength = Math.abs(length);
      best = { x: length * direction.x + 0, y: length * direction.y + 0 };
    }
  }

  return best;
};

export const updateMoveSelection = (
  editor,
  session,
  { delta = undefined, dragEvents = undefined, left = undefined, lockAxis = false, offset = undefined, snap = false, top = undefined } = {}
) => {
  return measurePerf(PERF_SPANS.transformMoveAbsolute, () => {
    if (!session) {
      return [];
    }

    if (offset) {
      const lockedOffset = lockAxis ? getAxisLockedOffset(offset) : offset;
      const snapped =
        snap && editor.snappingEnabled
        ? getSnappedMoveOffset(editor, session, lockedOffset, lockAxis)
        : { guides: [], offset: lockedOffset };

      editor.setSnapGuides(snapped.guides);
      return setMoveSelectionPreview(editor, session, snapped.offset);
    }

    if (delta) {
      return setMoveSelectionPreview(editor, session, {
        x: session.previewDelta.x + delta.x,
        y: session.previewDelta.y + delta.y,
      });
    }

    const absoluteDelta = getAbsoluteMoveDelta(session, {
      dragEvents,
      left,
      top,
    });

    if (!absoluteDelta) {
      return [];
    }

    return setMoveSelectionPreview(editor, session, absoluteDelta);
  });
};

export const moveSelectionBy = (editor, { x = 0, y = 0 } = {}) => {
  return measurePerf(PERF_SPANS.transformMoveBy, () => {
    const effectiveSelectedNodeIds = [
      ...new Set(
        editor.getEffectiveSelectionNodeIds().flatMap((id) => {
          const node = editor.getNode(id);

          return isArtboardNode(node)
            ? [id, ...getDescendantLeafNodeIds(editor.nodes, id)]
            : [id];
        })
      ),
    ];

    if (effectiveSelectedNodeIds.length === 0) {
      return [];
    }

    editor.updateNodes(effectiveSelectedNodeIds, (node) => ({
      transform: {
        x: round(getNodeX(node) + x, 2),
        y: round(getNodeY(node) + y, 2),
      },
    }));

    return effectiveSelectedNodeIds;
  });
};
