import { getMovableMask, placeMovedMask } from "../masks/mask-move";
import { carryMasks, translation } from "../masks/mask-rebase";
import { getDescendantLeafNodeIds, isArtboardNode } from "../nodes/node-tree";
import { getNodeX, getNodeY } from "../nodes/text/model";
import { measurePerf } from "../perf/perf-hooks";
import { PERF_SPANS } from "../perf/perf-labels";
import { round } from "../primitives/math";
import { SNAP_SCREEN_PX, snapBounds } from "../snapping/snap-match";
import { getSnapTargets, getUnionSnapBounds } from "../snapping/snap-targets";

export const beginMoveSelection = (
  editor,
  { nodeId = undefined, nodeIds = undefined } = {}
) => {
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

  const maskMove = getMovableMask(editor, requestedNodeIds);

  if (maskMove) {
    return {
      baseBBoxes: new Map(),
      baseSnapBounds: null,
      baseTransforms: new Map(),
      effectiveNodeIdSet: new Set<string>(),
      lockedAxis: null as "x" | "y" | null,
      maskMove,
      nodeIds: [maskMove.nodeId],
      previewDelta: { x: 0, y: 0 },
      previewNodeIdSet: new Set([maskMove.nodeId]),
      previewNodeIds: [maskMove.nodeId],
      snapTargets: null,
    };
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
    lockedAxis: null as "x" | "y" | null,
    snapTargets: null,
    maskMove: null,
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

    // An unlinked mask moves alone, through the document so it renders.
    if (session.maskMove) {
      editor.run(() => placeMovedMask(editor, session.maskMove, resolvedDelta));
      return;
    }

    editor.setSelectionDragPreview({
      delta: resolvedDelta,
      effectiveNodeIdSet: session.effectiveNodeIdSet,
      nodeIdSet: session.previewNodeIdSet,
      nodeIds: previewNodeIds,
    });
  });

  return previewNodeIds;
};

const getAbsoluteMoveDelta = (
  session,
  { dragEvents = undefined, left = undefined, top = undefined } = {}
) => {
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

  if (session.maskMove) {
    return session.nodeIds;
  }

  editor.run(() => {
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
    carryMasks(
      editor,
      session.previewNodeIds,
      translation(previewDelta.x, previewDelta.y)
    );
  });

  return session.nodeIds;
};

/**
 * Snaps the dragged selection bounds to nearby edges and centers. A Shift
 * axis lock is a precise constrained move, so it never snaps.
 */
const getSnappedMoveOffset = (editor, session, offset) => {
  const bounds = session.baseSnapBounds;

  if (!bounds) {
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
    { threshold: SNAP_SCREEN_PX / editor.zoom }
  );

  return {
    guides: result.guides,
    offset: { x: offset.x + result.delta.x, y: offset.y + result.delta.y },
  };
};

// Screen pixels the pointer must travel before a Shift lock picks an axis.
const AXIS_LOCK_DEAD_ZONE_PX = 6;
// The other axis must lead by this factor (about 55 degrees) to switch, so
// drags near 45 degrees hold their axis instead of flickering.
const AXIS_LOCK_SWITCH_RATIO = 1.4;

/**
 * Keeps a Shift drag on the horizontal or vertical screen axis it moves along
 * most. The choice is sticky for the gesture and ignores object rotation.
 */
const getAxisLockedOffset = (editor, session, offset) => {
  const absX = Math.abs(offset.x);
  const absY = Math.abs(offset.y);

  if (!session.lockedAxis) {
    if (Math.hypot(offset.x, offset.y) * editor.zoom < AXIS_LOCK_DEAD_ZONE_PX) {
      return { x: 0, y: 0 };
    }
    session.lockedAxis = absX >= absY ? "x" : "y";
  } else if (
    session.lockedAxis === "x" &&
    absY > absX * AXIS_LOCK_SWITCH_RATIO
  ) {
    session.lockedAxis = "y";
  } else if (
    session.lockedAxis === "y" &&
    absX > absY * AXIS_LOCK_SWITCH_RATIO
  ) {
    session.lockedAxis = "x";
  }

  return session.lockedAxis === "x"
    ? { x: offset.x, y: 0 }
    : { x: 0, y: offset.y };
};

export const updateMoveSelection = (
  editor,
  session,
  {
    delta = undefined,
    dragEvents = undefined,
    left = undefined,
    lockAxis = false,
    offset = undefined,
    snap = false,
    top = undefined,
  } = {}
) => {
  return measurePerf(PERF_SPANS.transformMoveAbsolute, () => {
    if (!session) {
      return [];
    }

    if (offset) {
      if (!lockAxis) {
        session.lockedAxis = null;
      }
      const lockedOffset = lockAxis
        ? getAxisLockedOffset(editor, session, offset)
        : offset;
      const snapped =
        snap && editor.snappingEnabled && !lockAxis
          ? getSnappedMoveOffset(editor, session, lockedOffset)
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

    const maskMove = getMovableMask(editor, editor.selectedNodeIds);

    if (maskMove) {
      editor.run(() => placeMovedMask(editor, maskMove, { x, y }));
      return [maskMove.nodeId];
    }

    editor.run(() => {
      editor.updateNodes(effectiveSelectedNodeIds, (node) => ({
        transform: {
          x: round(getNodeX(node) + x, 2),
          y: round(getNodeY(node) + y, 2),
        },
      }));
      carryMasks(editor, editor.selectedNodeIds, translation(x, y));
    });

    return effectiveSelectedNodeIds;
  });
};
