import type { NodeDocument, PathNodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { supportsNodeProperty } from "../../nodes/node-property-support";
import { getShapeCornerRadiusSummary } from "../../nodes/shape/shape-engine";
import { getPropertyDescriptor } from "./property-descriptors";
import { setSelectionColor as setSelectionColorInternal } from "./selection-colors";

export const VECTOR_AGGREGATE_PROPERTY_IDS: readonly string[] = [
  "appearance",
  "fillRule",
];

export const getVectorAggregatePropertyNodes = (
  editor: Editor,
  nodeId: string
): PathNodeDocument[] => {
  return editor
    .getChildNodeIds(nodeId)
    .map((childNodeId: string) => editor.getNode(childNodeId))
    .filter((node: NodeDocument | null): node is PathNodeDocument =>
      Boolean(node && node.type === "path")
    );
};

export const isVectorAggregatePropertySelection = (
  editor: Editor,
  nodeId: string
) => {
  const node = editor.getNode(nodeId);

  return (
    node?.type === "vector" &&
    editor.getPathEditingTargetNodeId(nodeId) === nodeId &&
    getVectorAggregatePropertyNodes(editor, nodeId).length > 1
  );
};

export const setSelectionProperty = (
  editor: Editor,
  propertyId: string,
  value: unknown,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  return setSelectionPropertyPerNode(editor, propertyId, () => value, nodeIds);
};

export const setSelectionPropertyPerNode = (
  editor: Editor,
  propertyId: string,
  resolveValue: (node: NodeDocument) => unknown,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  const descriptor = getPropertyDescriptor(propertyId);
  if (!descriptor) {
    return false;
  }

  const targetNodeIds = nodeIds
    .flatMap((nodeId) => {
      if (
        VECTOR_AGGREGATE_PROPERTY_IDS.includes(propertyId) &&
        isVectorAggregatePropertySelection(editor, nodeId)
      ) {
        return getVectorAggregatePropertyNodes(editor, nodeId).map(
          (node) => node.id
        );
      }

      return [editor.getPathEditingTargetNodeId(nodeId) || nodeId];
    })
    .filter((nodeId, index, values) => values.indexOf(nodeId) === index)
    .filter((nodeId) =>
      supportsNodeProperty(editor.getNode(nodeId), propertyId)
    );
  if (targetNodeIds.length === 0) {
    return false;
  }

  editor.updateNodes(targetNodeIds, (node: NodeDocument) => {
    const value = resolveValue(node);
    const nextValue =
      propertyId === "cornerRadius" &&
      node?.type === "shape" &&
      typeof value === "number"
        ? Math.min(
            Math.max(0, value),
            getShapeCornerRadiusSummary(node)?.max ?? Math.max(0, value)
          )
        : value;

    return descriptor.setValue(node, nextValue);
  });

  return true;
};

export const setSelectionColor = (
  editor: Editor,
  selectionColorId: string,
  value: string,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  return setSelectionColorInternal(editor, selectionColorId, value, nodeIds);
};
