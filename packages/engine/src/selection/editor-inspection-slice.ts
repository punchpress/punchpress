import type { NodeDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { EditorSelectionColorPreviewState } from "../editor-types";
import {
  beginSelectionColorChange as beginEditorSelectionColorChange,
  cancelSelectionColorChange as cancelEditorSelectionColorChange,
  commitSelectionColorChange as commitEditorSelectionColorChange,
  getSelectionColorPreviewForNode as getEditorSelectionColorPreviewForNode,
  getSelectionColorPreviewNode as getEditorSelectionColorPreviewNode,
  getSelectionColorPreviewValue as getEditorSelectionColorPreviewValue,
  isSelectionColorPreviewAffectingNode as isEditorSelectionColorPreviewAffectingNode,
  type SelectionColorChangeSession,
  type SelectionColorItem,
  updateSelectionColorChange as updateEditorSelectionColorChange,
} from "./inspection/selection-colors";
import {
  getSelectionColorList as getEditorSelectionColorList,
  getSelectionInspection as getEditorSelectionInspection,
  getSelectionProperty as getEditorSelectionProperty,
} from "./inspection/selection-inspection";
import {
  getCachedSelectionPropertiesSnapshot as getEditorCachedSelectionPropertiesSnapshot,
  getNodePropertySupport as getEditorNodePropertySupport,
  getSelectionProperties as getEditorSelectionProperties,
  getSelectionPropertiesKey as getEditorSelectionPropertiesKey,
  setSelectionColor as setEditorSelectionColor,
  setSelectionProperty as setEditorSelectionProperty,
} from "./inspection/selection-properties";
import type {
  SelectionPropertiesState,
  SelectionPropertyState,
} from "./inspection/selection-properties-types";

export interface EditorInspectionSlice {
  beginSelectionColorChange(
    selectionColorId: string,
    nodeIds?: readonly string[]
  ): SelectionColorChangeSession | null;
  cancelSelectionColorChange(): void;
  commitSelectionColorChange(
    session: SelectionColorChangeSession | null | undefined,
    value: string
  ): boolean;
  getNodePropertySupport(nodeId: string | null | undefined): {
    propertyIds: readonly string[];
    supports: (propertyId: string) => boolean;
  };
  getPaintNode(nodeId: string): NodeDocument | null;
  getSelectionColorPreviewForNode(
    nodeId: string
  ): { baseValue: string; value: string } | null;
  getSelectionColorPreviewValue(
    nodeId: string,
    propertyId: string,
    currentValue: string | null | undefined
  ): string;
  getSelectionColors(nodeIds?: readonly string[]): SelectionColorItem[];
  getSelectionInspection(nodeIds?: readonly string[]): {
    canDelete: boolean;
    hasAppearance: boolean;
    hasOpacity: boolean;
    hasSelectionColors: boolean;
    nodeId: string | null;
    nodeType: NodeDocument["type"] | null;
    selectionKind: "group" | "multi" | "none" | "single";
  };
  getSelectionProperties(nodeIds?: readonly string[]): SelectionPropertiesState;
  getSelectionPropertiesKey(nodeIds?: readonly string[]): string;
  getSelectionPropertiesSnapshot(nodeIds?: readonly string[]): {
    readonly key: string;
    selectionProperties: SelectionPropertiesState;
  };
  getSelectionProperty(
    propertyId: string,
    nodeIds?: readonly string[]
  ): SelectionPropertyState;
  isSelectionColorPreviewAffectingNode(nodeId: string): boolean;
  readonly selectionColorPreview: EditorSelectionColorPreviewState | null;
  setSelectionColor(
    selectionColorId: string,
    value: string,
    nodeIds?: readonly string[]
  ): boolean;
  setSelectionProperty(
    propertyId: string,
    value: unknown,
    nodeIds?: readonly string[]
  ): boolean;
  updateSelectionColorChange(
    session: SelectionColorChangeSession | null | undefined,
    value: string
  ): boolean;
}

export const editorInspectionSlice: EditorInspectionSlice & ThisType<Editor> = {
  get selectionColorPreview() {
    return this.selectionColorPreviewState;
  },

  getNodePropertySupport(nodeId) {
    return getEditorNodePropertySupport(this.getNode(nodeId));
  },

  setSelectionProperty(propertyId, value, nodeIds) {
    return setEditorSelectionProperty(
      this,
      propertyId,
      value,
      nodeIds ?? this.selectedNodeIds
    );
  },

  getSelectionProperties(nodeIds) {
    return getEditorSelectionProperties(this, nodeIds ?? this.selectedNodeIds);
  },

  getSelectionPropertiesKey(nodeIds) {
    return getEditorSelectionPropertiesKey(
      this,
      nodeIds ?? this.selectedNodeIds
    );
  },

  getSelectionPropertiesSnapshot(nodeIds) {
    return getEditorCachedSelectionPropertiesSnapshot(
      this,
      nodeIds ?? this.selectedNodeIds
    );
  },

  getSelectionInspection(nodeIds) {
    return getEditorSelectionInspection(this, nodeIds ?? this.selectedNodeIds);
  },

  getSelectionProperty(propertyId, nodeIds) {
    return getEditorSelectionProperty(
      this,
      propertyId,
      nodeIds ?? this.selectedNodeIds
    );
  },

  getSelectionColors(nodeIds) {
    return getEditorSelectionColorList(this, nodeIds ?? this.selectedNodeIds);
  },

  setSelectionColor(selectionColorId, value, nodeIds) {
    return setEditorSelectionColor(
      this,
      selectionColorId,
      value,
      nodeIds ?? this.selectedNodeIds
    );
  },

  beginSelectionColorChange(selectionColorId, nodeIds) {
    return beginEditorSelectionColorChange(
      this,
      selectionColorId,
      nodeIds ?? this.selectedNodeIds
    );
  },

  updateSelectionColorChange(session, value) {
    return updateEditorSelectionColorChange(this, session, value);
  },

  commitSelectionColorChange(session, value) {
    this.selectionColorPreviewState = null;
    this.notifyInteractionPreviewChanged();

    return commitEditorSelectionColorChange(this, session, value);
  },

  cancelSelectionColorChange() {
    cancelEditorSelectionColorChange(this);
  },

  getSelectionColorPreviewValue(nodeId, propertyId, currentValue) {
    return getEditorSelectionColorPreviewValue(
      this,
      nodeId,
      propertyId,
      currentValue ?? ""
    );
  },

  isSelectionColorPreviewAffectingNode(nodeId) {
    return isEditorSelectionColorPreviewAffectingNode(this, nodeId);
  },

  getSelectionColorPreviewForNode(nodeId) {
    return getEditorSelectionColorPreviewForNode(this, nodeId);
  },

  getPaintNode(nodeId) {
    return getEditorSelectionColorPreviewNode(this, this.getNode(nodeId));
  },
};
