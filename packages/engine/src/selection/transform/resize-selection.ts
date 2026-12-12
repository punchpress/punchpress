import type { Editor } from "../../editor";
import { isContainerNode } from "../../nodes/node-tree";
import type {
  ResizeCorner,
  ResizeDirection,
} from "../../nodes/primitives/geometry-types";
import {
  getCornerPointFromBounds,
  getResizeAnchorFromBounds,
  getResizeCorner,
} from "../../nodes/primitives/group-resize";
import { getNodeWorldPoint } from "../../nodes/primitives/rotation";
import { beginResizeSelection } from "./resize-selection-begin";
import {
  commitResizeSelection,
  scaleSessionMasks,
} from "./resize-selection-commit";
import { updateResizeSelection } from "./resize-selection-update";

export { beginResizeSelection } from "./resize-selection-begin";
export { commitResizeSelection } from "./resize-selection-commit";
export { updateResizeSelection } from "./resize-selection-update";

const CORNER_DIRECTION: Record<ResizeCorner, ResizeDirection> = {
  ne: [1, -1],
  nw: [-1, -1],
  se: [1, 1],
  sw: [-1, 1],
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
