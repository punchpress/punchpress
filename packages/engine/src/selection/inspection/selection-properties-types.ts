import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { isGroupNode } from "../../nodes/node-tree";
import type { SelectionColorItem } from "./selection-colors";

export interface SelectionPropertyState {
  id: string;
  isMixed: boolean;
  value: unknown;
}

export interface SelectionPropertiesState {
  canDelete: boolean;
  properties: Record<string, SelectionPropertyState>;
  selectedCount: number;
  selectedNode: NodeDocument | null;
  selectedNodeIds: string[];
  selectionColors: SelectionColorItem[];
  selectionKind: "group" | "multi" | "none" | "single";
}

export const getSelectionPropertiesKeyFromState = (
  selectionProperties: SelectionPropertiesState
) => {
  const keyedProperties = Object.fromEntries(
    Object.entries(selectionProperties.properties).map(
      ([propertyId, property]) => [
        propertyId,
        property.isMixed ? "mixed" : property.value,
      ]
    )
  );

  return JSON.stringify({
    canDelete: selectionProperties.canDelete,
    properties: keyedProperties,
    selectionColors: selectionProperties.selectionColors.map(
      (selectionColor) => [
        selectionColor.fieldId,
        selectionColor.id,
        selectionColor.usageCount,
      ]
    ),
    selectedNodeId: selectionProperties.selectedNode?.id || null,
    selectionKind: selectionProperties.selectionKind,
  });
};

export const getPropertyTargetNodeIds = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  return nodeIds
    .map((nodeId) => editor.getPathEditingTargetNodeId(nodeId) || nodeId)
    .filter(Boolean)
    .filter((nodeId, index, values) => values.indexOf(nodeId) === index);
};

export const getSelectionKind = (
  selectedNodes: readonly NodeDocument[]
): SelectionPropertiesState["selectionKind"] => {
  if (selectedNodes.length === 0) {
    return "none";
  }

  if (selectedNodes.length > 1) {
    return "multi";
  }

  return isGroupNode(selectedNodes[0]) ? "group" : "single";
};
