import type { NodeDocument } from "@punchpress/punch-schema";
import { getBakedEffectContainers } from "../../appearance/effects/effect-transform";
import { carryMasks, rotateAbout } from "../../appearance/masks/mask-rebase";
import { measurePerf } from "../../document/perf/perf-hooks";
import { PERF_SPANS } from "../../document/perf/perf-labels";
import type { Editor } from "../../editor";
import { isContainerNode } from "../../nodes/node-tree";
import { getRotatedNodeUpdate } from "../../nodes/primitives/rotation";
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
