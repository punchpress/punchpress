import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import {
  getSelectionInspection as getEditorSelectionInspection,
  getSelectionProperty as getEditorSelectionProperty,
} from "./inspection/selection-inspection";
import {
  getCachedSelectionPropertiesSnapshot as getEditorCachedSelectionPropertiesSnapshot,
  getNodePropertySupport as getEditorNodePropertySupport,
  getSelectionProperties as getEditorSelectionProperties,
  getSelectionPropertiesKey as getEditorSelectionPropertiesKey,
  setSelectionProperty as setEditorSelectionProperty,
} from "./inspection/selection-properties";
import type {
  SelectionPropertiesState,
  SelectionPropertyState,
} from "./inspection/selection-properties-types";

export interface EditorSelectionPropertiesApi {
  getInspection(nodeIds?: readonly string[]): {
    canDelete: boolean;
    hasAppearance: boolean;
    hasOpacity: boolean;
    hasSelectionColors: boolean;
    nodeId: string | null;
    nodeType: NodeDocument["type"] | null;
    selectionKind: "group" | "multi" | "none" | "single";
  };
  getNodePropertySupport(nodeId: string | null | undefined): {
    propertyIds: readonly string[];
    supports: (propertyId: string) => boolean;
  };
  getProperties(nodeIds?: readonly string[]): SelectionPropertiesState;
  getPropertiesKey(nodeIds?: readonly string[]): string;
  getPropertiesSnapshot(nodeIds?: readonly string[]): {
    readonly key: string;
    selectionProperties: SelectionPropertiesState;
  };
  getProperty(
    propertyId: string,
    nodeIds?: readonly string[]
  ): SelectionPropertyState;
  setProperty(
    propertyId: string,
    value: unknown,
    nodeIds?: readonly string[]
  ): boolean;
}

export const createEditorSelectionPropertiesApi = (
  editor: Editor
): EditorSelectionPropertiesApi => ({
  getNodePropertySupport(nodeId) {
    return getEditorNodePropertySupport(editor.nodes.get(nodeId));
  },

  setProperty(propertyId, value, nodeIds) {
    return setEditorSelectionProperty(
      editor,
      propertyId,
      value,
      nodeIds ?? editor.selection.ids
    );
  },

  getProperties(nodeIds) {
    return getEditorSelectionProperties(
      editor,
      nodeIds ?? editor.selection.ids
    );
  },

  getPropertiesKey(nodeIds) {
    return getEditorSelectionPropertiesKey(
      editor,
      nodeIds ?? editor.selection.ids
    );
  },

  getPropertiesSnapshot(nodeIds) {
    return getEditorCachedSelectionPropertiesSnapshot(
      editor,
      nodeIds ?? editor.selection.ids
    );
  },

  getInspection(nodeIds) {
    return getEditorSelectionInspection(
      editor,
      nodeIds ?? editor.selection.ids
    );
  },

  getProperty(propertyId, nodeIds) {
    return getEditorSelectionProperty(
      editor,
      propertyId,
      nodeIds ?? editor.selection.ids
    );
  },
});
