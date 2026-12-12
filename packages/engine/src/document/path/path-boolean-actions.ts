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
import { createHeadlessPaperCompiler } from "../../nodes/primitives/headless-paper-compiler";
import type {
  PaperPathLike,
  PaperScopeLike,
} from "../../nodes/primitives/paper-types";
import {
  createDefaultVectorContainerNode,
  createDefaultVectorNode,
} from "../../nodes/vector/model";
import { finishEditingIfNeeded } from "../../tools/editing/editing-actions";
import {
  BOOLEAN_OPERATIONS,
  type BooleanOperation,
  type BooleanSourceEntry,
  createContourFromPaperPath,
  createPaperItemFromSource,
  getPaperResultPaths,
  performBooleanOperation,
  roundBooleanCoordinate,
} from "./path-boolean-paper";

interface StyleTemplate {
  appearance: AppearanceDocument | undefined;
  fillRule: VectorFillRuleDocument;
}

interface BooleanSourceSelection {
  parentId: string;
  sources: BooleanSourceEntry[];
  styleTemplate: StyleTemplate;
}

const paperCompiler = createHeadlessPaperCompiler();

const isBooleanOperation = (value: string): value is BooleanOperation => {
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

// The whole stack of the style source carries over to the result.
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

const getBooleanSourceSelection = (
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

const createResultNodes = (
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
    // The result keeps the bottom vector operand's layer name.
    ...(bottomOperand?.type === "vector" && bottomOperand.name
      ? { name: bottomOperand.name }
      : {}),
    parentId,
    pathComposition: paths.length > 1 ? "compound-fill" : "independent",
  };

  return [vectorNode, ...pathNodes];
};

// Pairs path operands with result paths under the same parent, bottom first,
// so recreated paths keep the operands' generated layer labels.
const getOperandLabelReplacements = (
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

export const canApplyBooleanOperation = (
  editor: Editor,
  operation: string,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  if (!isBooleanOperation(operation)) {
    return false;
  }

  return Boolean(getBooleanSourceSelection(editor, nodeIds));
};

export const applyBooleanOperation = (
  editor: Editor,
  operation: string,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  if (!isBooleanOperation(operation)) {
    return false;
  }

  const selection = getBooleanSourceSelection(editor, nodeIds);

  if (!selection) {
    return false;
  }

  finishEditingIfNeeded(editor);
  editor.stopPathEditing();

  const resultNodes = paperCompiler.run((rawScope) => {
    const scope = rawScope as PaperScopeLike;
    const sourceItems = selection.sources
      .map((source) => createPaperItemFromSource(scope, source))
      .filter((item): item is PaperPathLike => Boolean(item));

    if (sourceItems.length !== selection.sources.length) {
      return [];
    }

    const resultItem = performBooleanOperation(operation, sourceItems);

    if (!resultItem) {
      return [];
    }

    return createResultNodes(editor, resultItem, selection);
  });

  if (resultNodes.length === 0) {
    return false;
  }

  editor.run(() => {
    if (
      selection.parentId &&
      editor.getNode(selection.parentId)?.type === "vector"
    ) {
      editor
        .getState()
        .updateNodeById(selection.parentId, (node: NodeDocument) => {
          if (node.type !== "vector") {
            return node;
          }

          return {
            ...node,
            compoundWrapper: false,
            pathComposition:
              resultNodes.length > 1 ? "compound-fill" : "independent",
          };
        });
    }

    editor.nodeTree.inheritGeneratedLayerLabels(
      editor.nodes,
      getOperandLabelReplacements(selection, resultNodes)
    );
    editor.getState().replaceNodeBlocks([...nodeIds], resultNodes);

    if (
      selection.parentId &&
      editor.getNode(selection.parentId)?.type === "vector"
    ) {
      editor.setSelectedNodes([selection.parentId]);
    }
  });

  return true;
};
