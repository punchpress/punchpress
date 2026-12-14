import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { Point } from "../nodes";
import {
  createEditorDocumentPathCornersApi,
  type EditorDocumentPathCornersApi,
} from "./editor-document-path-corners-api";
import {
  createEditorDocumentPathPointsApi,
  type EditorDocumentPathPointsApi,
} from "./editor-document-path-points-api";
import {
  createEditorDocumentPathTopologyApi,
  type EditorDocumentPathTopologyApi,
} from "./editor-document-path-topology-api";
import {
  updateEditablePath as updateEditorEditablePath,
  updateVectorContours as updateEditorVectorContours,
} from "./path/editable-path-actions";
import {
  applyBooleanOperation as applyEditorBooleanOperation,
  canApplyBooleanOperation as canEditorApplyBooleanOperation,
} from "./path/path-boolean-actions";
import type { BooleanOperation } from "./path/path-boolean-paper";
import { setVectorPathComposition as setEditorVectorPathComposition } from "./path/path-composition-actions";
import {
  canMakeCompoundPath as canEditorMakeCompoundPath,
  canReleaseCompoundPath as canEditorReleaseCompoundPath,
  makeCompoundPath as makeEditorCompoundPath,
  releaseCompoundPath as releaseEditorCompoundPath,
} from "./path/path-compound-actions";
import {
  canJoinCurves as canEditorJoinCurves,
  canMergeCurves as canEditorMergeCurves,
  canSeparateCurves as canEditorSeparateCurves,
  hasMixedCurveStyles as editorHasMixedCurveStyles,
  joinCurves as joinEditorCurves,
  mergeCurves as mergeEditorCurves,
  separateCurves as separateEditorCurves,
} from "./path/path-curve-actions";
import { getSelectionBooleanOperations as getEditorSelectionBooleanOperations } from "./path/selection-boolean-operations";
import {
  canConvertShapeToPath as canEditorConvertShapeToPath,
  convertShapeToPath as convertEditorShapeToPath,
} from "./path/shape-convert-actions";

interface UpdateContoursOptions {
  pinnedLocalPoint?: Point | null;
  pinnedWorldPoint?: Point | null;
}

export interface EditorDocumentPathsApi extends EditorDocumentPathTopologyApi {
  canApplyBooleanOperation(
    operation: BooleanOperation,
    nodeIds?: readonly string[]
  ): boolean;
  canConvertShape(nodeId?: string | null): boolean;
  canJoinCurves(nodeIds?: string[]): boolean;
  canMakeCompound(nodeIds?: string[]): boolean;
  canMergeCurves(nodeIds?: string[]): boolean;
  canReleaseCompound(nodeIds?: string[]): boolean;
  canSeparateCurves(nodeIds?: string[]): boolean;
  convertShape(nodeId?: string | null): boolean;
  readonly corners: EditorDocumentPathCornersApi;
  exclude(nodeIds?: string[]): boolean;
  getBooleanOperations(nodeIds?: string[]): { hasAny: boolean };
  hasMixedCurveStyles(nodeIds?: string[]): boolean;
  intersect(nodeIds?: string[]): boolean;
  joinCurves(nodeIds?: string[]): boolean;
  makeCompound(nodeIds?: string[]): boolean;
  mergeCurves(nodeIds?: string[]): boolean;
  readonly points: EditorDocumentPathPointsApi;
  releaseCompound(nodeIds?: string[]): boolean;
  separateCurves(nodeIds?: string[]): boolean;
  setComposition(
    nodeId: string,
    pathComposition: string | null | undefined
  ): boolean;
  subtract(nodeIds?: string[]): boolean;
  unite(nodeIds?: string[]): boolean;
  updateContours(
    nodeId: string,
    contours: VectorContourDocument[],
    options?: UpdateContoursOptions
  ): boolean;
  updateEditable(
    nodeId: string,
    contours: VectorContourDocument[],
    options?: UpdateContoursOptions
  ): boolean;
}

export const createEditorDocumentPathsApi = (
  editor: Editor
): EditorDocumentPathsApi => {
  const corners = createEditorDocumentPathCornersApi(editor);
  const points = createEditorDocumentPathPointsApi(editor);
  const topology = createEditorDocumentPathTopologyApi(editor);

  return {
    ...topology,
    corners,
    points,

    getBooleanOperations(nodeIds) {
      return getEditorSelectionBooleanOperations(
        editor,
        nodeIds ?? editor.selection.ids
      );
    },

    canApplyBooleanOperation(operation, nodeIds) {
      return canEditorApplyBooleanOperation(
        editor,
        operation,
        nodeIds ?? editor.selection.ids
      );
    },

    canMakeCompound(nodeIds) {
      return canEditorMakeCompoundPath(editor, nodeIds ?? editor.selection.ids);
    },

    canReleaseCompound(nodeIds) {
      return canEditorReleaseCompoundPath(
        editor,
        nodeIds ?? editor.selection.ids
      );
    },

    makeCompound(nodeIds) {
      return makeEditorCompoundPath(editor, nodeIds ?? editor.selection.ids);
    },

    releaseCompound(nodeIds) {
      return releaseEditorCompoundPath(editor, nodeIds ?? editor.selection.ids);
    },

    canConvertShape(nodeId) {
      return canEditorConvertShapeToPath(
        editor,
        nodeId === undefined ? editor.selection.id : nodeId
      );
    },

    convertShape(nodeId) {
      return convertEditorShapeToPath(
        editor,
        nodeId === undefined ? editor.selection.id : nodeId
      );
    },

    setComposition(nodeId, pathComposition) {
      return setEditorVectorPathComposition(editor, nodeId, pathComposition);
    },

    canMergeCurves(nodeIds) {
      return canEditorMergeCurves(editor, nodeIds ?? editor.selection.ids);
    },

    hasMixedCurveStyles(nodeIds) {
      return editorHasMixedCurveStyles(editor, nodeIds ?? editor.selection.ids);
    },

    mergeCurves(nodeIds) {
      return mergeEditorCurves(editor, nodeIds ?? editor.selection.ids);
    },

    canSeparateCurves(nodeIds) {
      return canEditorSeparateCurves(editor, nodeIds ?? editor.selection.ids);
    },

    separateCurves(nodeIds) {
      return separateEditorCurves(editor, nodeIds ?? editor.selection.ids);
    },

    canJoinCurves(nodeIds) {
      return canEditorJoinCurves(editor, nodeIds ?? editor.selection.ids);
    },

    joinCurves(nodeIds) {
      return joinEditorCurves(editor, nodeIds ?? editor.selection.ids);
    },

    unite(nodeIds) {
      return applyEditorBooleanOperation(
        editor,
        "unite",
        nodeIds ?? editor.selection.ids
      );
    },

    subtract(nodeIds) {
      return applyEditorBooleanOperation(
        editor,
        "subtract",
        nodeIds ?? editor.selection.ids
      );
    },

    intersect(nodeIds) {
      return applyEditorBooleanOperation(
        editor,
        "intersect",
        nodeIds ?? editor.selection.ids
      );
    },

    exclude(nodeIds) {
      return applyEditorBooleanOperation(
        editor,
        "exclude",
        nodeIds ?? editor.selection.ids
      );
    },

    updateContours(nodeId, contours, options) {
      return updateEditorVectorContours(editor, nodeId, contours, options);
    },

    updateEditable(nodeId, contours, options) {
      return updateEditorEditablePath(editor, nodeId, contours, options);
    },
  };
};
