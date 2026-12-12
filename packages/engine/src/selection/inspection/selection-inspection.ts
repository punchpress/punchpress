import type { Editor } from "../../editor";
import { getCachedSelectionPropertiesSnapshot } from "./selection-properties";

type SelectionKind = "group" | "multi" | "none" | "single";

export const getSelectionInspection = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  const {
    canDelete,
    properties,
    selectedNode,
    selectionColors,
    selectionKind,
  } = getSelectionPropertiesState(editor, nodeIds);

  return {
    canDelete: Boolean(canDelete),
    hasAppearance: Boolean(properties.appearance),
    hasOpacity: Boolean(properties.opacity),
    hasSelectionColors: selectionColors.length > 0,
    nodeId: selectedNode?.id ?? null,
    nodeType: selectedNode?.type ?? null,
    selectionKind: selectionKind as SelectionKind,
  };
};

export const getSelectionProperty = (
  editor: Editor,
  propertyId: string,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  return (
    getSelectionPropertiesState(editor, nodeIds).properties[propertyId] ?? null
  );
};

export const getSelectionColorList = (
  editor: Editor,
  nodeIds: readonly string[] = editor.selectedNodeIds
) => {
  return getSelectionPropertiesState(editor, nodeIds).selectionColors;
};

const getSelectionPropertiesState = (
  editor: Editor,
  nodeIds: readonly string[]
) => {
  return getCachedSelectionPropertiesSnapshot(editor, nodeIds)
    .selectionProperties;
};
