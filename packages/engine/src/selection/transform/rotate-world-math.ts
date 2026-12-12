import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import type { Bounds, Point } from "../../nodes/primitives/geometry-types";
import { round } from "../../nodes/primitives/math";
import {
  getLocalBoundsCenter,
  getRotatedNodeUpdate,
  rotatePointAround,
} from "../../nodes/primitives/rotation";
import {
  applyMatrixToPoint,
  getMatrixRotation,
  getNodeLocalMatrix,
  IDENTITY_MATRIX,
  invertMatrix,
  multiplyMatrix,
} from "./node-transform-matrix";
import type { BaseNodeWithBBox } from "./transform-session-types";

export const getTransformNumber = (
  node: NodeDocument | null | undefined,
  key: "rotation" | "scaleX" | "scaleY" | "x" | "y",
  fallback = 0
): number => {
  const value = node && "transform" in node ? node.transform?.[key] : undefined;

  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

const getParentWorldMatrix = (
  editor: Editor,
  node: NodeDocument,
  baseNodes: Map<string, BaseNodeWithBBox>
) => {
  const ancestors: { bbox: Bounds; node: NodeDocument }[] = [];
  let currentParentId: string | undefined = node.parentId;

  while (currentParentId && currentParentId !== "root") {
    const baseParent = baseNodes.get(currentParentId);
    const parentNode: NodeDocument | null =
      baseParent || editor.getNode(currentParentId);

    if (!parentNode) {
      break;
    }

    const parentBounds =
      baseParent?.bbox || editor.getNodeTransformBounds(parentNode.id);

    if (!parentBounds) {
      break;
    }

    ancestors.push({ bbox: parentBounds, node: parentNode });
    currentParentId = parentNode.parentId;
  }

  return ancestors.reverse().reduce((matrix, ancestor) => {
    return multiplyMatrix(
      matrix,
      getNodeLocalMatrix(ancestor.node, ancestor.bbox)
    );
  }, IDENTITY_MATRIX);
};

export const getWorldRotateNodeUpdate = (
  editor: Editor,
  baseNode: BaseNodeWithBBox,
  bbox: Bounds,
  baseNodes: Map<string, BaseNodeWithBBox>,
  selectionCenter: Point,
  deltaRotation: number
) => {
  const localCenter = getLocalBoundsCenter(bbox);
  const parentMatrix = getParentWorldMatrix(editor, baseNode, baseNodes);
  const nodeCenterInParent = {
    x: getTransformNumber(baseNode, "x") + localCenter.x,
    y: getTransformNumber(baseNode, "y") + localCenter.y,
  };
  const nodeWorldCenter = applyMatrixToPoint(parentMatrix, nodeCenterInParent);
  const nextWorldCenter = rotatePointAround(
    nodeWorldCenter,
    selectionCenter,
    deltaRotation
  );
  const inverseParentMatrix = invertMatrix(parentMatrix);

  if (!inverseParentMatrix) {
    return getRotatedNodeUpdate(baseNode, bbox, selectionCenter, deltaRotation);
  }

  const nextParentCenter = applyMatrixToPoint(
    inverseParentMatrix,
    nextWorldCenter
  );
  const parentRotation = getMatrixRotation(parentMatrix);
  const nodeWorldRotation =
    parentRotation + getTransformNumber(baseNode, "rotation");

  return {
    transform: {
      rotation: round(nodeWorldRotation + deltaRotation - parentRotation, 2),
      x: round(nextParentCenter.x - localCenter.x, 2),
      y: round(nextParentCenter.y - localCenter.y, 2),
    },
  };
};
