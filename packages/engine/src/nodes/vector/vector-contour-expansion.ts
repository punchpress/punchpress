import {
  type AppearanceDocument,
  type NodeDocument,
  type PathNodeDocument,
  ROOT_PARENT_ID,
  type TransformDocument,
  type VectorFillRuleDocument,
  type VectorNodeDocument,
} from "@punchpress/punch-schema";
import { createDefaultPathNode } from "../path/model";
import { withPathNodeContours } from "../path/path-contours";
import { createId } from "../text/model";
import { DEFAULT_VECTOR_PATH_COMPOSITION } from "./vector-path-composition";
import type {
  ContourOwnedVectorNode,
  VectorContourWithStyle,
} from "./vector-types";

export const isContourOwnedVector = (
  node: NodeDocument | ContourOwnedVectorNode | null | undefined
): node is ContourOwnedVectorNode => {
  return Boolean(
    node?.type === "vector" &&
    "contours" in node &&
    Array.isArray(node.contours) &&
    node.contours.length > 0
  );
};

interface CreatePathNodeFromContourOptions {
  defaultTransform: TransformDocument;
  fallbackAppearance?: AppearanceDocument | null;
  fallbackFillRule?: VectorFillRuleDocument;
  id?: string;
  parentId: string;
}

const createPathNodeFromContour = (
  contour: VectorContourWithStyle,
  {
    defaultTransform,
    fallbackAppearance = null,
    fallbackFillRule = "nonzero",
    id,
    parentId,
  }: CreatePathNodeFromContourOptions
): PathNodeDocument => {
  const baseNode = createDefaultPathNode(parentId);

  return withPathNodeContours(
    {
      ...baseNode,
      appearance:
        contour.appearance ?? fallbackAppearance ?? baseNode.appearance,
      fillRule: contour.fillRule ?? fallbackFillRule,
      id: contour.id || id || createId(),
      parentId,
      transform: defaultTransform,
      visible: contour.visible !== false,
    },
    [
      {
        closed: contour.closed,
        segments: contour.segments,
      },
    ]
  );
};

export const expandContourOwnedVectorNode = (
  node: ContourOwnedVectorNode
): (PathNodeDocument | VectorNodeDocument)[] => {
  const contours = node.contours || [];

  if (contours.length === 0) {
    return [];
  }

  if (contours.length === 1) {
    return [
      createPathNodeFromContour(contours[0], {
        defaultTransform: node.transform,
        fallbackAppearance: node.appearance ?? null,
        fallbackFillRule: node.fillRule ?? "nonzero",
        id: node.id,
        parentId: node.parentId || ROOT_PARENT_ID,
      }),
    ];
  }

  const vectorNode: VectorNodeDocument = {
    compoundWrapper: node.compoundWrapper ?? false,
    id: node.id,
    name: node.name,
    opacity: node.opacity ?? 1,
    parentId: node.parentId || ROOT_PARENT_ID,
    pathComposition: node.pathComposition ?? DEFAULT_VECTOR_PATH_COMPOSITION,
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x: 0,
      y: 0,
    },
    type: "vector",
    visible: node.visible !== false,
  };

  const childPathNodes = contours.map((contour, contourIndex) => {
    return createPathNodeFromContour(contour, {
      defaultTransform: node.transform,
      fallbackAppearance: node.appearance ?? null,
      fallbackFillRule: node.fillRule ?? "nonzero",
      id: contour.id || `${node.id}-path-${contourIndex + 1}`,
      parentId: vectorNode.id,
    });
  });

  return [vectorNode, ...childPathNodes];
};
