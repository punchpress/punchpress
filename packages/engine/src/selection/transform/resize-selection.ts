import type { Editor } from "../../editor";
import {
  getCornerPointFromBounds,
  getNodeWorldPoint,
  getResizeAnchorFromBounds,
  getResizeCorner,
  isContainerNode,
  type ResizeCorner,
  type ResizeDirection,
} from "../../nodes";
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
  const requestedSelectedNodeIds = editor.selection.ids.filter(
    (nodeId: string) => editor.nodes.get(nodeId)
  );
  const effectiveSelectedNodeIds = editor.nodes.getEffectiveSelectionIds();
  const includesContainerSelection = requestedSelectedNodeIds.some(
    (nodeId: string) => isContainerNode(editor.nodes.get(nodeId))
  );

  if (effectiveSelectedNodeIds.length === 0) {
    return [];
  }

  const direction = CORNER_DIRECTION[corner];

  if (!direction) {
    return [];
  }

  if (effectiveSelectedNodeIds.length === 1 && !includesContainerSelection) {
    const selectedNode = editor.nodes.get(effectiveSelectedNodeIds[0]);
    const bbox = selectedNode?.id
      ? editor.nodes.getTransformBounds(selectedNode.id)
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
      : editor.selection.ids;
  const effectiveSelectionBounds = editor.selection.getBounds(selectionNodeIds);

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
