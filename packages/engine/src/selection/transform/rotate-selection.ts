import type { NodeDocument } from "@punchpress/punch-schema";
import {
  carryMasks,
  getBakedEffectContainers,
  rotateAbout,
} from "../../appearance";
import type { Editor } from "../../editor";
import { getRotatedNodeUpdate, isContainerNode } from "../../nodes";
import { measurePerf } from "../../perf-hooks";
import { PERF_SPANS } from "../../perf-labels";
import {
  applyAggregateRotation,
  getRotateSelectionCenter,
  getSnappedDeltaRotation,
} from "./rotate-selection-helpers";
import type {
  BaseNodeWithBBox,
  RotateSelectionSession,
} from "./transform-session-types";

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
    nodeIds?.filter((currentNodeId) => editor.nodes.get(currentNodeId)) ||
    (nodeId
      ? [nodeId].filter((currentNodeId) => editor.nodes.get(currentNodeId))
      : null) ||
    editor.selection.ids;
  const resolvedNodeIds =
    editor.nodes.getEffectiveSelectionIds(requestedNodeIds);
  const includesContainerSelection = requestedNodeIds.some((currentNodeId) => {
    return isContainerNode(editor.nodes.get(currentNodeId));
  });

  if (
    resolvedNodeIds.length === 0 ||
    requestedNodeIds.some(
      (currentNodeId) => editor.nodes.getRotateMode(currentNodeId) === "none"
    )
  ) {
    return null;
  }

  const baseNodes = new Map<string, BaseNodeWithBBox>();

  for (const currentNodeId of resolvedNodeIds) {
    const rotatedNode = editor.nodes.get(currentNodeId);
    const bbox = rotatedNode
      ? editor.nodes.getTransformBounds(currentNodeId) ||
        // oxlint-disable-next-line punchpress/no-engine-frame-geometry -- rotation math wants the unrotated box
        editor.nodes.getFrame(currentNodeId)?.bounds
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
    editor.nodes.getRotateMode(requestedNodeIds[0]) === "self"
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
    effectContainers: getBakedEffectContainers(
      editor,
      requestedNodeIds,
      resolvedNodeIds
    ),
    effectiveNodeIdSet: new Set(resolvedNodeIds),
    mode: "aggregate",
    nodeIds: [...resolvedNodeIds],
    previewDeltaRotation: 0,
    previewNodeIdSet: new Set([...resolvedNodeIds, ...requestedNodeIds]),
    previewNodeIds: requestedNodeIds,
    selectionCenter,
  };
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

      editor.selection.preview.setDrag({
        effectiveNodeIdSet: session.effectiveNodeIdSet,
        nodeIdSet: session.previewNodeIdSet,
        nodeIds: previewNodeIds,
        rotate: {
          center: session.selectionCenter,
          centerCanvas: session.selectionCenter,
          deltaRotation,
        },
      });

      return previewNodeIds;
    }

    editor.nodes.updateMany(session.nodeIds, (node: NodeDocument) => {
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
      editor.selection.preview.setDrag(null);
      return [];
    }

    if (session.mode !== "aggregate") {
      return session.nodeIds || [];
    }

    const deltaRotation = session.previewDeltaRotation || 0;
    editor.selection.preview.setDrag(null);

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

export const rotateSelectionBy = (
  editor: Editor,
  {
    deltaRotation = 0,
    queueRefresh = true,
  }: { deltaRotation?: number; queueRefresh?: boolean } = {}
) => {
  const selectedNodeIds = editor.selection.ids.filter((nodeId: string) => {
    return editor.nodes.get(nodeId);
  });
  const effectiveSelectedNodeIds =
    editor.nodes.getEffectiveSelectionIds(selectedNodeIds);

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
