import type { VectorContourDocument } from "@punchpress/punch-schema";
import type { Editor } from "../editor";
import type { Point } from "../nodes/primitives/geometry-types";
import { getSelectionBooleanOperations as getEditorSelectionBooleanOperations } from "../selection/inspection/selection-boolean-operations";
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
import {
  canConvertShapeToPath as canEditorConvertShapeToPath,
  convertShapeToPath as convertEditorShapeToPath,
} from "./path/shape-convert-actions";

interface UpdateContoursOptions {
  pinnedLocalPoint?: Point | null;
  pinnedWorldPoint?: Point | null;
}

export interface EditorPathCommandsSlice {
  canApplyBooleanOperation(
    operation: BooleanOperation,
    nodeIds?: readonly string[]
  ): boolean;
  canConvertShapeToPath(nodeId?: string | null): boolean;
  canJoinCurves(nodeIds?: string[]): boolean;
  canMakeCompoundPath(nodeIds?: string[]): boolean;
  canMergeCurves(nodeIds?: string[]): boolean;
  canReleaseCompoundPath(nodeIds?: string[]): boolean;
  canSeparateCurves(nodeIds?: string[]): boolean;
  convertShapeToPath(nodeId?: string | null): boolean;
  excludeSelection(nodeIds?: string[]): boolean;
  getSelectionBooleanOperations(nodeIds?: string[]): { hasAny: boolean };
  hasMixedCurveStyles(nodeIds?: string[]): boolean;
  intersectSelection(nodeIds?: string[]): boolean;
  joinCurves(nodeIds?: string[]): boolean;
  makeCompoundPath(nodeIds?: string[]): boolean;
  mergeCurves(nodeIds?: string[]): boolean;
  releaseCompoundPath(nodeIds?: string[]): boolean;
  separateCurves(nodeIds?: string[]): boolean;
  setVectorPathComposition(
    nodeId: string,
    pathComposition: string | null | undefined
  ): boolean;
  subtractSelection(nodeIds?: string[]): boolean;
  uniteSelection(nodeIds?: string[]): boolean;
  updateEditablePath(
    nodeId: string,
    contours: VectorContourDocument[],
    options?: UpdateContoursOptions
  ): boolean;
  updateVectorContours(
    nodeId: string,
    contours: VectorContourDocument[],
    options?: UpdateContoursOptions
  ): boolean;
}

export const editorPathCommandsSlice: EditorPathCommandsSlice &
  ThisType<Editor> = {
  getSelectionBooleanOperations(nodeIds) {
    return getEditorSelectionBooleanOperations(
      this,
      nodeIds ?? this.selectedNodeIds
    );
  },

  canApplyBooleanOperation(operation, nodeIds) {
    return canEditorApplyBooleanOperation(
      this,
      operation,
      nodeIds ?? this.selectedNodeIds
    );
  },

  canMakeCompoundPath(nodeIds) {
    return canEditorMakeCompoundPath(this, nodeIds ?? this.selectedNodeIds);
  },

  canReleaseCompoundPath(nodeIds) {
    return canEditorReleaseCompoundPath(this, nodeIds ?? this.selectedNodeIds);
  },

  makeCompoundPath(nodeIds) {
    return makeEditorCompoundPath(this, nodeIds ?? this.selectedNodeIds);
  },

  releaseCompoundPath(nodeIds) {
    return releaseEditorCompoundPath(this, nodeIds ?? this.selectedNodeIds);
  },

  canConvertShapeToPath(nodeId) {
    return canEditorConvertShapeToPath(
      this,
      nodeId === undefined ? this.selectedNodeId : nodeId
    );
  },

  convertShapeToPath(nodeId) {
    return convertEditorShapeToPath(
      this,
      nodeId === undefined ? this.selectedNodeId : nodeId
    );
  },

  setVectorPathComposition(nodeId, pathComposition) {
    return setEditorVectorPathComposition(this, nodeId, pathComposition);
  },

  canMergeCurves(nodeIds) {
    return canEditorMergeCurves(this, nodeIds ?? this.selectedNodeIds);
  },

  hasMixedCurveStyles(nodeIds) {
    return editorHasMixedCurveStyles(this, nodeIds ?? this.selectedNodeIds);
  },

  mergeCurves(nodeIds) {
    return mergeEditorCurves(this, nodeIds ?? this.selectedNodeIds);
  },

  canSeparateCurves(nodeIds) {
    return canEditorSeparateCurves(this, nodeIds ?? this.selectedNodeIds);
  },

  separateCurves(nodeIds) {
    return separateEditorCurves(this, nodeIds ?? this.selectedNodeIds);
  },

  canJoinCurves(nodeIds) {
    return canEditorJoinCurves(this, nodeIds ?? this.selectedNodeIds);
  },

  joinCurves(nodeIds) {
    return joinEditorCurves(this, nodeIds ?? this.selectedNodeIds);
  },

  uniteSelection(nodeIds) {
    return applyEditorBooleanOperation(
      this,
      "unite",
      nodeIds ?? this.selectedNodeIds
    );
  },

  subtractSelection(nodeIds) {
    return applyEditorBooleanOperation(
      this,
      "subtract",
      nodeIds ?? this.selectedNodeIds
    );
  },

  intersectSelection(nodeIds) {
    return applyEditorBooleanOperation(
      this,
      "intersect",
      nodeIds ?? this.selectedNodeIds
    );
  },

  excludeSelection(nodeIds) {
    return applyEditorBooleanOperation(
      this,
      "exclude",
      nodeIds ?? this.selectedNodeIds
    );
  },

  updateVectorContours(nodeId, contours, options) {
    return updateEditorVectorContours(this, nodeId, contours, options);
  },

  updateEditablePath(nodeId, contours, options) {
    return updateEditorEditablePath(this, nodeId, contours, options);
  },
};
