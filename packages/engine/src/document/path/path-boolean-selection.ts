import type {
  AppearanceDocument,
  NodeDocument,
  PathNodeDocument,
  ShapeNodeDocument,
  VectorFillRuleDocument,
  VectorNodeDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { createDefaultPathNode } from "../../nodes/path/model";
import {
  getPathNodeContours,
  withPathNodeContours,
} from "../../nodes/path/path-contours";
import type { PaperPathLike } from "../../nodes/primitives/paper-types";
import {
  createDefaultVectorContainerNode,
  createDefaultVectorNode,
} from "../../nodes/vector/model";
import {
  BOOLEAN_OPERATIONS,
  type BooleanOperation,
  type BooleanSourceEntry,
  createContourFromPaperPath,
  getPaperResultPaths,
  roundBooleanCoordinate,
} from "./path-boolean-paper";

export interface StyleTemplate {
  appearance: AppearanceDocument | undefined;
  fillRule: VectorFillRuleDocument;
}

export interface BooleanSourceSelection {
  parentId: string;
  sources: BooleanSourceEntry[];
  styleTemplate: StyleTemplate;
}

export const isBooleanOperation = (
  value: string
): value is BooleanOperation => {
  return BOOLEAN_OPERATIONS.includes(value as BooleanOperation);
};

const isBooleanSourceNode = (
  node: NodeDocument | null | undefined
): node is PathNodeDocument | ShapeNodeDocument | VectorNodeDocument => {
  return (
    node?.type === "path" || node?.type === "shape" || node?.type === "vector"
  );
};

const isClosedPathNode = (pathNode: PathNodeDocument) => {
  return getPathNodeContours(pathNode).every((contour) => contour.closed);
};

const getStyleTemplateFromNode = (
  editor: Editor,
  node: NodeDocument | null | undefined
): StyleTemplate | null => {
  if (node?.type === "path") {
    return { appearance: node.appearance, fillRule: node.fillRule };
  }

  if (node?.type === "shape") {
    return { appearance: node.appearance, fillRule: "nonzero" };
  }

  if (node?.type === "vector") {
    const childPathNodes = (editor.getChildNodeIds(node.id) as string[])
      .map((nodeId: string) => editor.getNode(nodeId) as NodeDocument | null)
      .filter(
        (childNode): childNode is PathNodeDocument => childNode?.type === "path"
      );

    return getStyleTemplateFromNode(editor, childPathNodes.at(-1) || null);
  }

  return null;
};

export const getBooleanSourceSelection = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
): BooleanSourceSelection | null => {
  const selectedNodes = (editor.nodes as NodeDocument[]).filter((node) => {
    return nodeIds.includes(node.id);
  });

  if (selectedNodes.length < 2) {
    return null;
  }

  const firstNode = selectedNodes[0];

  if (!(
    firstNode &&
    selectedNodes.every(
      (
        node
      ): node is PathNodeDocument | ShapeNodeDocument | VectorNodeDocument => {
        return (
          isBooleanSourceNode(node) && node.parentId === firstNode.parentId
        );
      }
    )
  )) {
    return null;
  }

  const sources: BooleanSourceEntry[] = [];

  for (const node of selectedNodes) {
    if (node.type === "path") {
      if (!isClosedPathNode(node)) {
        return null;
      }
      sources.push({ node, pathNodes: [node] });
      continue;
    }

    if (node.type === "shape") {
      sources.push({ node, pathNodes: [] });
      continue;
    }

    const pathNodes = (editor.getChildNodeIds(node.id) as string[])
      .map((nodeId: string) => editor.getNode(nodeId) as NodeDocument | null)
      .filter(
        (childNode): childNode is PathNodeDocument => childNode?.type === "path"
      );

    if (!(pathNodes.length > 0 && pathNodes.every(isClosedPathNode))) {
      return null;
    }

    sources.push({
      node,
      pathNodes,
    });
  }

  const styleSourceNode = selectedNodes.at(-1) || null;
  const styleTemplate = getStyleTemplateFromNode(editor, styleSourceNode);

  if (!styleTemplate) {
    return null;
  }

  return {
    parentId: firstNode.parentId,
    sources,
    styleTemplate,
  };
};

export const createBooleanResultNodes = (
  editor: Editor,
  resultItem: PaperPathLike,
  selection: BooleanSourceSelection
): NodeDocument[] => {
  const { parentId, styleTemplate } = selection;
  const paths = getPaperResultPaths(resultItem);

  if (paths.length === 0) {
    return [];
  }

  const parentNode = parentId ? editor.getNode(parentId) : null;
  const resultVectorId =
    parentNode?.type === "vector"
      ? parentNode.id
      : createDefaultVectorNode().id;
  const center = resultItem.bounds.center;
  const pathTransform = {
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    x: roundBooleanCoordinate(center.x),
    y: roundBooleanCoordinate(center.y),
  };
  const pathNodes: PathNodeDocument[] = paths.map((path) => {
    const contour = createContourFromPaperPath(path, center);
    const baseNode = createDefaultPathNode(resultVectorId);

    return withPathNodeContours(
      {
        ...baseNode,
        ...(styleTemplate.appearance
          ? { appearance: styleTemplate.appearance }
          : {}),
        fillRule: styleTemplate.fillRule,
        transform: pathTransform,
      },
      [contour]
    );
  });

  if (parentNode?.type === "vector") {
    return pathNodes;
  }

  const bottomOperand = selection.sources[0]?.node;
  const vectorNode: VectorNodeDocument = {
    ...createDefaultVectorContainerNode(),
    compoundWrapper: false,
    id: resultVectorId,
    ...(bottomOperand?.type === "vector" && bottomOperand.name
      ? { name: bottomOperand.name }
      : {}),
    parentId,
    pathComposition: paths.length > 1 ? "compound-fill" : "independent",
  };

  return [vectorNode, ...pathNodes];
};

export const getOperandLabelReplacements = (
  selection: BooleanSourceSelection,
  resultNodes: readonly NodeDocument[]
) => {
  const operands = selection.sources
    .map((source) => source.node)
    .filter((node): node is PathNodeDocument => node.type === "path");
  const results = resultNodes.filter((node): node is PathNodeDocument => {
    return node.type === "path" && node.parentId === selection.parentId;
  });

  return results.slice(0, operands.length).map((toNode, index) => ({
    fromNodeId: operands[index].id,
    toNode,
  }));
};
