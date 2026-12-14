import type { Editor } from "@punchpress/engine";
import { drillIntoGroupSelection } from "./canvas-group-drill-in";
import {
  getCanvasDeepLeafNodeIdAtPoint,
  getCanvasVectorChildPathNodeIdAtPoint,
} from "./canvas-overlay/vector-path/canvas-node-hit-target";

const focusNearestGroupAncestor = (editor: Editor, nodeId: string) => {
  let currentNode = editor.nodes.get(nodeId);

  while (currentNode?.parentId) {
    const parentNode = editor.nodes.get(currentNode.parentId);

    if (!parentNode) {
      return;
    }

    if (parentNode.type === "group") {
      editor.selection.setFocusedGroup(parentNode.id);
      return;
    }

    currentNode = parentNode;
  }
};

const getCanvasEditingEntryNodeId = (
  editor: Editor,
  nodeId: string,
  clientPoint: { x: number; y: number } | null | undefined
) => {
  const defaultTargetNodeId =
    editor.tools.pathEditing.getEntryNodeId(nodeId) || nodeId;

  if (!(
    clientPoint &&
    typeof clientPoint.x === "number" &&
    typeof clientPoint.y === "number"
  )) {
    return defaultTargetNodeId;
  }

  const hitNodeId = getCanvasDeepLeafNodeIdAtPoint(
    editor,
    clientPoint.x,
    clientPoint.y
  );
  const requestedNode = editor.nodes.get(nodeId);
  const vectorChildHitNodeId =
    requestedNode?.type === "vector"
      ? getCanvasVectorChildPathNodeIdAtPoint(
          editor,
          nodeId,
          clientPoint.x,
          clientPoint.y
        )
      : null;
  const targetHitNodeId = vectorChildHitNodeId || hitNodeId;

  if (!targetHitNodeId) {
    return defaultTargetNodeId;
  }

  const requestedSelectionTargetNodeId =
    editor.nodes.getSelectionTargetId(nodeId) || nodeId;
  const hitSelectionTargetNodeId =
    editor.nodes.getSelectionTargetId(targetHitNodeId) || targetHitNodeId;

  if (hitSelectionTargetNodeId !== requestedSelectionTargetNodeId) {
    return defaultTargetNodeId;
  }

  return (
    editor.tools.pathEditing.getEntryNodeId(targetHitNodeId) || targetHitNodeId
  );
};

export const openCanvasNodeEditingMode = (
  editor: Editor,
  nodeId: string | null | undefined,
  options: { clientPoint?: { x: number; y: number } | null } = {}
) => {
  if (!nodeId) {
    return false;
  }

  const targetNodeId = getCanvasEditingEntryNodeId(
    editor,
    nodeId,
    options.clientPoint
  );
  const node = editor.nodes.get(targetNodeId);
  const nodeEditCapabilities = editor.nodes.getEditCapabilities(targetNodeId);

  if (!(node && nodeEditCapabilities)) {
    return false;
  }

  if (nodeEditCapabilities.requiresPathEditing) {
    focusNearestGroupAncestor(editor, node.id);
    const didStart = editor.tools.pathEditing.start(node.id);

    if (didStart) {
      editor.tools.setActive("node");
    }

    return didStart;
  }

  if (drillIntoGroupSelection(editor, nodeId)) {
    return true;
  }

  if (nodeEditCapabilities.canEditText && node.type === "text") {
    editor.tools.textEditing.start(node);
    return true;
  }

  return false;
};
