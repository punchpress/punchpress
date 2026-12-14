import {
  type PathNodeDocument,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { areAppearancesEqual, getNodeAppearance } from "../../appearance";
import type { Editor } from "../../editor";
import {
  createId,
  getPathNodeContours,
  withPathNodeContours,
} from "../../nodes";
import {
  cloneContour,
  getContoursInTargetNodeSpace,
  getNearestEndpointPair,
} from "./path-curve-geometry";
import { getPathContourJoinResult } from "./path-topology-actions";

const getSelectedPathNodes = (
  editor: Editor,
  nodeIds: readonly string[]
): PathNodeDocument[] => {
  return nodeIds
    .map((nodeId) => editor.nodes.get(nodeId))
    .filter((node): node is PathNodeDocument => node?.type === "path");
};

const hasSameParent = (nodes: readonly PathNodeDocument[]) => {
  const parentId = nodes[0]?.parentId;

  return Boolean(parentId && nodes.every((node) => node.parentId === parentId));
};

const getMergeablePathSelection = (
  editor: Editor,
  nodeIds: readonly string[]
): PathNodeDocument[] | null => {
  const pathNodes = getSelectedPathNodes(editor, nodeIds);

  return pathNodes.length >= 2 &&
    pathNodes.length === nodeIds.length &&
    hasSameParent(pathNodes)
    ? pathNodes
    : null;
};

const getSeparatablePathSelection = (
  editor: Editor,
  nodeIds: readonly string[]
): PathNodeDocument | null => {
  if (nodeIds.length !== 1) {
    return null;
  }

  const pathNode = editor.nodes.get(nodeIds[0]);

  return pathNode?.type === "path" && getPathNodeContours(pathNode).length > 1
    ? pathNode
    : null;
};

const getJoinablePathSelection = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  const pathNodes = getMergeablePathSelection(editor, nodeIds);

  if (pathNodes?.length !== 2) {
    return null;
  }

  const targetNode = pathNodes[0];
  const contours = getContoursInTargetNodeSpace(editor, targetNode, pathNodes);
  const points = contours ? getNearestEndpointPair(contours) : null;
  const result =
    contours && points ? getPathContourJoinResult(contours, points) : null;

  return result ? { pathNodes, result, targetNode } : null;
};

export const canMergeCurves = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  return Boolean(getMergeablePathSelection(editor, nodeIds));
};

export const hasMixedCurveStyles = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  const pathNodes = getMergeablePathSelection(editor, nodeIds);

  if (!pathNodes) {
    return false;
  }

  const first = pathNodes[0];

  return pathNodes.slice(1).some((node) => {
    return (
      node.opacity !== first.opacity ||
      node.fillRule !== first.fillRule ||
      !areAppearancesEqual(getNodeAppearance(node), getNodeAppearance(first))
    );
  });
};

export const mergeCurves = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  const pathNodes = getMergeablePathSelection(editor, nodeIds);

  if (!pathNodes) {
    return false;
  }

  const targetNode = pathNodes[0];
  const contours = getContoursInTargetNodeSpace(editor, targetNode, pathNodes);

  if (!contours) {
    return false;
  }

  editor.tools.textEditing.finishIfNeeded();
  editor.run(() => {
    editor.getState().replaceNodeBlocks(
      pathNodes.map((pathNode) => pathNode.id),
      [withPathNodeContours(targetNode, contours)]
    );
    editor.selection.set([targetNode.id]);
  });

  return true;
};

export const canSeparateCurves = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  return Boolean(getSeparatablePathSelection(editor, nodeIds));
};

export const separateCurves = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  const pathNode = getSeparatablePathSelection(editor, nodeIds);

  if (!pathNode) {
    return false;
  }

  const contours = getPathNodeContours(pathNode);

  editor.tools.textEditing.finishIfNeeded();
  editor.run(() => {
    const separatedPathNodes = contours.map((contour, index) => {
      return {
        ...withPathNodeContours(pathNode, [cloneContour(contour)]),
        id: index === 0 ? pathNode.id : createId(),
        parentId: pathNode.parentId || ROOT_PARENT_ID,
      };
    });

    editor.getState().replaceNodeBlocks([pathNode.id], separatedPathNodes);
    editor.selection.set(separatedPathNodes.map((node) => node.id));
  });

  return true;
};

export const canJoinCurves = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  return Boolean(getJoinablePathSelection(editor, nodeIds));
};

export const joinCurves = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selection.ids
) => {
  const selection = getJoinablePathSelection(editor, nodeIds);

  if (!selection) {
    return false;
  }

  editor.tools.textEditing.finishIfNeeded();
  editor.run(() => {
    editor.getState().replaceNodeBlocks(
      selection.pathNodes.map((pathNode) => pathNode.id),
      [withPathNodeContours(selection.targetNode, selection.result.contours)]
    );
    editor.selection.set([selection.targetNode.id]);
  });

  return true;
};
