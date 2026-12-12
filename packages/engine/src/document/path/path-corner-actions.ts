import type {
  NodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type {
  LegacyVectorNodeWithContours,
  PathEditingPointRef,
} from "../../nodes/node-capabilities-types";
import { getPathNodeContours } from "../../nodes/path/path-contours";
import {
  canRoundShapePoint,
  getShapeCornerRadiusSummaryForPoints,
  getShapeEditablePathContours,
  getShapePointCornerControl,
  setShapeCornerRadius,
  setShapePointCornerRadius as setShapePointCornerRadiusValue,
} from "../../nodes/shape/shape-engine";
import {
  canRoundVectorPoint,
  getEligibleVectorCornerPoints,
  getStableVectorCornerRadiusMax,
  getVectorCornerRadiusSummary,
  getVectorPointCornerControl,
  setAllVectorPointCornerRadii,
  setVectorPointCornerRadius,
} from "../../nodes/vector/vector-corner-controls";

const getScopedCornerPoints = (editor: Editor, nodeId: string) => {
  return editor.pathEditingPoints.length > 0 &&
    (!editor.pathEditingNodeId || editor.pathEditingNodeId === nodeId)
    ? editor.pathEditingPoints
    : null;
};

const getScopedCornerSummaryPoints = (
  editor: Editor,
  nodeId: string,
  contours: VectorContourDocument[]
) => {
  const scopedPoints = getScopedCornerPoints(editor, nodeId);

  if (!scopedPoints?.length) {
    return null;
  }

  return getEligibleVectorCornerPoints(contours, scopedPoints).length > 0
    ? scopedPoints
    : null;
};

const resolvePathCornerSourceNode = (
  editor: Editor,
  nodeId: string,
  sourceNode: NodeDocument | null | undefined
) => {
  if (sourceNode?.id === nodeId) {
    return sourceNode;
  }

  return editor.getNode(nodeId);
};

const getContourOwnedNodeContours = (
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

const commitContoursUpdate = (
  editor: Editor,
  nodeId: string,
  nodeType: "path" | "vector",
  nextContours: VectorContourDocument[]
) => {
  editor.run(() => {
    editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
      if (currentNode.type !== nodeType) {
        return currentNode;
      }

      return {
        ...currentNode,
        contours: nextContours,
      } as NodeDocument;
    });
  });
};

export const canRoundPathPoint = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
) => {
  const node = editor.getNode(nodeId);

  if (!point) {
    return false;
  }

  if (node?.type === "shape") {
    return canRoundShapePoint(node, point);
  }

  const contours = getContourOwnedNodeContours(node);
  return contours ? canRoundVectorPoint(contours, point) : false;
};

export const getPathPointCornerControl = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
) => {
  const node = editor.getNode(nodeId);

  if (!point) {
    return null;
  }

  if (node?.type === "shape") {
    return getShapePointCornerControl(node, point);
  }

  const contours = getContourOwnedNodeContours(node);
  return contours ? getVectorPointCornerControl(contours, point) : null;
};

export const getPathPointCornerRadius = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined
) => {
  return getPathPointCornerControl(editor, nodeId, point)?.currentRadius ?? 0;
};

export const getPathCornerRadiusSummary = (editor: Editor, nodeId: string) => {
  const node = editor.getNode(nodeId);

  if (!node) {
    return null;
  }

  if (node.type === "shape") {
    return getShapeCornerRadiusSummaryForPoints(
      node,
      getScopedCornerSummaryPoints(
        editor,
        nodeId,
        getShapeEditablePathContours(node) ?? []
      )
    );
  }

  const contours = getContourOwnedNodeContours(node);

  if (!contours) {
    return null;
  }

  return getVectorCornerRadiusSummary(
    contours,
    getScopedCornerSummaryPoints(editor, nodeId, contours)
  );
};

export const getPathCornerRadiusStableMax = (
  editor: Editor,
  nodeId: string
) => {
  const node = editor.getNode(nodeId);

  if (!node) {
    return 0;
  }

  if (node.type === "shape") {
    return (
      getShapeCornerRadiusSummaryForPoints(
        node,
        getScopedCornerSummaryPoints(
          editor,
          nodeId,
          getShapeEditablePathContours(node) ?? []
        )
      )?.max || 0
    );
  }

  const contours = getContourOwnedNodeContours(node);

  if (!contours) {
    return 0;
  }

  return getStableVectorCornerRadiusMax(
    contours,
    getScopedCornerSummaryPoints(editor, nodeId, contours)
  );
};

export const setPathPointCornerRadius = (
  editor: Editor,
  nodeId: string,
  point: PathEditingPointRef | null | undefined,
  cornerRadius: number,
  sourceNode: NodeDocument | null = null
) => {
  const node = resolvePathCornerSourceNode(editor, nodeId, sourceNode);

  if (!(node && point)) {
    return false;
  }

  if (node.type === "shape") {
    const patch = setShapePointCornerRadiusValue(node, point, cornerRadius);

    if (!(canRoundShapePoint(node, point) && patch)) {
      return false;
    }

    editor.run(() => {
      editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
        if (currentNode.type !== "shape") {
          return currentNode;
        }

        return {
          ...currentNode,
          ...patch,
        };
      });
    });

    return true;
  }

  if (!(node.type === "path" || node.type === "vector")) {
    return false;
  }

  const contours = getContourOwnedNodeContours(node);
  const nextContours = contours
    ? setVectorPointCornerRadius(contours, point, cornerRadius)
    : null;

  if (!nextContours) {
    return false;
  }

  commitContoursUpdate(editor, nodeId, node.type, nextContours);
  return true;
};

export const setPathCornerRadius = (
  editor: Editor,
  nodeId: string,
  cornerRadius: number,
  sourceNode: NodeDocument | null = null
) => {
  const node = resolvePathCornerSourceNode(editor, nodeId, sourceNode);

  if (!node) {
    return false;
  }

  if (node.type === "shape") {
    const patch = setShapeCornerRadius(
      node,
      cornerRadius,
      getScopedCornerPoints(editor, nodeId)
    );

    if (!patch) {
      return false;
    }

    editor.run(() => {
      editor.getState().updateNodeById(nodeId, (currentNode: NodeDocument) => {
        if (currentNode.type !== "shape") {
          return currentNode;
        }

        return {
          ...currentNode,
          ...patch,
        };
      });
    });

    return true;
  }

  if (!(node.type === "path" || node.type === "vector")) {
    return false;
  }

  const contours = getContourOwnedNodeContours(node);
  const nextContours = contours
    ? setAllVectorPointCornerRadii(
        contours,
        cornerRadius,
        getScopedCornerPoints(editor, nodeId)
      )
    : null;

  if (!nextContours) {
    return false;
  }

  commitContoursUpdate(editor, nodeId, node.type, nextContours);
  return true;
};
