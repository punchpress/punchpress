import type {
  NodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { LegacyVectorNodeWithContours } from "../../nodes/node-capabilities-types";
import { getPathNodeContours } from "../../nodes/path/path-contours";
import { getPathContourJoinResult } from "./path-topology-join";
import {
  getCloseResult,
  getSplitResult,
  type PathPoint,
} from "./path-topology-split";

export { getPathContourJoinResult } from "./path-topology-join";

const getContourOwnedContours = (
  node: NodeDocument | null | undefined
): VectorContourDocument[] | null => {
  if (node?.type === "path") {
    return getPathNodeContours(node);
  }

  if (node?.type === "vector") {
    return (node as LegacyVectorNodeWithContours).contours ?? [];
  }

  return null;
};

export const canSplitVectorPath = (
  node: NodeDocument | null | undefined,
  point: PathPoint | null
) => {
  const contours = getContourOwnedContours(node);
  return Boolean(contours && point && getSplitResult(contours, point));
};

export const splitVectorPath = (
  editor: Editor,
  nodeId: string,
  point: PathPoint | null
) => {
  const node = editor.getNode(nodeId);
  const contours = getContourOwnedContours(node);

  if (!(
    node &&
    contours &&
    point &&
    (node.type === "path" || node.type === "vector")
  )) {
    return false;
  }

  const result = getSplitResult(contours, point);

  if (!result) {
    return false;
  }

  const nodeType = node.type;
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (currentNode.type !== nodeType) {
        return currentNode;
      }

      return {
        ...currentNode,
        contours: result.contours,
      } as NodeDocument;
    });

    if (node.type === "path") {
      editor.getState().setFocusedGroupId(node.parentId);
      editor.getState().setPathEditingNodeId(nodeId);
    }

    editor
      .getState()
      .setPathEditingPoints(result.selectedPoints, result.primaryPoint);
  });

  return true;
};

export const canJoinVectorPathEndpoints = (
  node: NodeDocument | null | undefined,
  points: PathPoint[]
) => {
  const contours = getContourOwnedContours(node);
  return Boolean(contours && getPathContourJoinResult(contours, points));
};

export const joinVectorPathEndpoints = (
  editor: Editor,
  nodeId: string,
  points: PathPoint[]
) => {
  const node = editor.getNode(nodeId);
  const contours = getContourOwnedContours(node);

  if (!(node && contours && (node.type === "path" || node.type === "vector"))) {
    return false;
  }

  const result = getPathContourJoinResult(contours, points);

  if (!result) {
    return false;
  }

  const nodeType = node.type;
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (currentNode.type !== nodeType) {
        return currentNode;
      }

      return {
        ...currentNode,
        contours: result.contours,
      } as NodeDocument;
    });
    editor
      .getState()
      .setPathEditingPoints(result.selectedPoints, result.primaryPoint);
  });

  return true;
};

export const canCloseVectorPathContour = (
  node: NodeDocument | null | undefined,
  point: PathPoint | null = null
) => {
  const contours = getContourOwnedContours(node);
  return Boolean(contours && getCloseResult(contours, point));
};

export const closeVectorPathContour = (
  editor: Editor,
  nodeId: string,
  point: PathPoint | null = null
) => {
  const node = editor.getNode(nodeId);
  const contours = getContourOwnedContours(node);
  const result = contours ? getCloseResult(contours, point) : null;

  if (!result) {
    return false;
  }

  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (!(currentNode.type === "path" || currentNode.type === "vector")) {
        return currentNode;
      }

      return {
        ...currentNode,
        contours: result.contours,
      } as NodeDocument;
    });
    editor
      .getState()
      .setPathEditingPoints(result.selectedPoints, result.primaryPoint);
  });

  return true;
};
