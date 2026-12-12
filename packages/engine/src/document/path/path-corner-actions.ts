import type {
  NodeDocument,
  ShapeNodeDocument,
  VectorContourDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { PathEditingPointRef } from "../../nodes/node-capabilities-types";
import {
  canRoundShapePoint,
  setShapeCornerRadius,
  setShapePointCornerRadius as setShapePointCornerRadiusValue,
} from "../../nodes/shape/shape-engine";
import {
  setAllVectorPointCornerRadii,
  setVectorPointCornerRadius,
} from "../../nodes/vector/vector-corner-controls";
import {
  getContourOwnedNodeContours,
  getScopedCornerPoints,
} from "./path-corner-queries";

export {
  canRoundPathPoint,
  getPathCornerRadiusStableMax,
  getPathCornerRadiusSummary,
  getPathPointCornerControl,
  getPathPointCornerRadius,
} from "./path-corner-queries";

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

const commitShapeCornerPatch = (
  editor: Editor,
  nodeId: string,
  patch: Partial<ShapeNodeDocument>
) => {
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

    commitShapeCornerPatch(editor, nodeId, patch);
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

    commitShapeCornerPatch(editor, nodeId, patch);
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
